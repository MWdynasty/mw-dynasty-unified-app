-- Aggregate access comparisons only. Stored intervals can change retroactively.
begin;
create function private.mw_founder_lifecycle()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if private.mw_authenticated_uid() is distinct from auth.uid() or auth.uid() is null
    or private.mw_is_founder() is not true
    or not exists (select 1 from public.profiles p where p.user_id=auth.uid()
      and p.role::text='founder_owner' and p.account_status::text='active') then
    raise exception 'Founder access required' using errcode='42501';
  end if;
  return (
    with periods as (select days, now()-days*interval '24 hours' as cutoff from (values(30),(90)) t(days)),
    members as (
      select days,user_id,plan_code,
        bool_or(access_starts_at<=cutoff and (access_ends_at is null or access_ends_at>cutoff)) as prior,
        bool_or(access_ends_at is null or access_ends_at>now()) as current_access
      from periods cross join public.membership_entitlements
      where user_id is not null and plan_code is not null and access_starts_at<=now()
        and status in ('active','trialing','cancelled','expired')
      group by days,user_id,plan_code
    ), cohorts as (
      select days,plan_code,count(*) filter(where prior) as starting,
        count(*) filter(where prior and current_access) as retained,
        count(*) filter(where prior and not current_access) as lost,
        count(*) filter(where not prior and current_access) as gained
      from members group by days,plan_code
    ), changes as (
      select days,direction,count(*) as total from periods cross join public.billing_transitions
      where completed_at>cutoff and completed_at<=now() and status='completed'
        and direction in ('upgrade','downgrade') group by days,direction
    ), touches as (
      select session_key,created_at,event_type,
        case lower(trim(source))
          when 'mw-influencer' then 'Influencer'
          when 'mw-referral' then 'Referral'
          when 'instagram' then 'Instagram'
          when 'facebook' then 'Facebook'
          when 'google' then 'Google'
          when 'tiktok' then 'TikTok'
          when 'youtube' then 'YouTube'
          when 'email' then 'Email'
          else case when nullif(trim(source),'') is null then 'Unknown' else 'Other' end
        end as channel
      from public.founder_web_events
      where created_at between now()-interval '30 days' and now()
        and nullif(trim(session_key),'') is not null
    ), ordered as (
      select *,min(created_at) over(partition by session_key) as first_at,
        max(created_at) over(partition by session_key) as last_at from touches
    ), journeys as (
      select session_key,
        case when count(distinct channel) filter(where created_at=first_at)=1
          then min(channel) filter(where created_at=first_at) else 'Unknown' end as first_source,
        case when count(distinct channel) filter(where created_at=last_at)=1
          then min(channel) filter(where created_at=last_at) else 'Unknown' end as last_source,
        bool_or(event_type='signup_start') as started,
        bool_or(event_type='signup_complete') as submitted
      from ordered group by session_key
    ), sources as (
      select first_source,last_source,count(*) as sessions,
        count(*) filter(where started) as starts,count(*) filter(where submitted) as submissions
      from journeys group by first_source,last_source
    )
    select jsonb_build_object('as_of',now(),
      'sources',coalesce((select jsonb_agg(to_jsonb(s) order by sessions desc,first_source,last_source) from sources s),'[]'::jsonb),
      'cohorts',coalesce((select jsonb_agg(to_jsonb(c) order by days,plan_code) from cohorts c),'[]'::jsonb),
      'changes',coalesce((select jsonb_agg(to_jsonb(t)) from changes t),'[]'::jsonb),
      'ending',(select count(distinct beneficiary_user_id) from public.billing_subscriptions
        where cancel_at_period_end and current_period_end>now() and status in ('active','trialing','cancelled')),
      'observers',(select jsonb_build_object('accepted',count(accepted_by),'coaches',count(distinct accepted_by),
        'pending',count(*) filter(where accepted_by is null and invite_expires_at>now()))
        from private.mw_evolve_observers)
    )
  );
end;
$$;
create function public.mw_founder_lifecycle()
returns jsonb language sql stable security invoker set search_path='' as $$
  select private.mw_founder_lifecycle();
$$;
revoke all on function private.mw_founder_lifecycle(),public.mw_founder_lifecycle() from public,anon,authenticated;
grant execute on function private.mw_founder_lifecycle(),public.mw_founder_lifecycle() to authenticated;
commit;
