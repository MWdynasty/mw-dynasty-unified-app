-- Founder-only pilot readiness state. This exposes gates without enabling rollout.
create or replace function private.mw_founder_acquisition_snapshot()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if private.mw_authenticated_uid() is distinct from auth.uid() or auth.uid() is null
    or private.mw_is_founder() is not true
    or not exists (select 1 from public.profiles p where p.user_id=auth.uid()
      and p.role::text='founder_owner' and p.account_status::text='active') then
    raise exception 'Founder access required' using errcode='42501';
  end if;
  return jsonb_build_object(
    'pilot',coalesce((select jsonb_agg(jsonb_build_object('id',id,'pilot_slot',pilot_slot,'pilot_step',pilot_step,'label',coalesce(organization,name,'Coach')) order by pilot_slot)
      from public.founder_crm_leads where pilot_slot is not null),'[]'::jsonb),
    'campaigns',coalesce((select jsonb_agg(to_jsonb(x) order by x.name,x.id) from (
      select c.id,c.name,c.channel,c.status,c.code,
        count(distinct e.session_key) filter (where e.event_type='signup_start') as signup_starts,
        count(distinct e.session_key) filter (where e.event_type='signup_complete') as signup_submissions
      from public.founder_marketing_campaigns c left join public.founder_web_events e
        on e.source=c.channel and e.campaign=c.code and e.created_at>=now()-interval '30 days'
        and e.created_at<=now() and e.audience='athlete' and e.page_path='/athlete/signup.html'
        and e.event_type in ('signup_start','signup_complete')
      where c.channel in ('mw-referral','mw-influencer') group by c.id,c.name,c.channel,c.status,c.code
    ) x),'[]'::jsonb),
    'web_window_days',30,
    'outreach_delivery_enabled',false,
    'paid_attribution_available',false,
    'observer_rollout_enabled',coalesce((select enabled from private.mw_evolve_observer_rollout where singleton),false),
    'readiness_as_of',now()
  );
end;
$$;
