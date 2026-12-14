-- Acquisition uses the existing Founder CRM, campaigns and website telemetry.
alter table public.founder_crm_leads
  add column if not exists pilot_slot smallint,
  add column if not exists pilot_step text;
alter table public.founder_crm_leads
  add constraint founder_crm_pilot_slot_valid check (
    (pilot_slot is null and pilot_step is null) or
    (pilot_slot is not null and pilot_slot between 1 and 20
     and lead_type = 'coach' and pilot_step is not null
     and pilot_step in ('candidate','setup_verified','practice_saved','repeat_verified','paused'))
  );
create unique index founder_crm_pilot_slot_unique on public.founder_crm_leads(pilot_slot)
  where pilot_slot is not null;

create or replace function private.mw_founder_acquisition_snapshot()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if private.mw_authenticated_uid() is distinct from auth.uid() or auth.uid() is null
    or private.mw_is_founder() is not true
    or not exists (select 1 from public.profiles p where p.user_id=auth.uid()
      and p.role::text='founder_owner' and p.account_status::text='active') then
    raise exception 'Founder access required' using errcode='42501';
  end if;
  return (
    with pilot as (
      select id, pilot_slot, pilot_step, coalesce(organization,name,'Coach') as label
      from public.founder_crm_leads where pilot_slot is not null
    ), registered as (
      select id,name,channel,status,'mw-'||left(replace(id::text,'-',''),16) as code
      from public.founder_marketing_campaigns
      where channel in ('mw-referral','mw-influencer')
      order by created_at desc limit 100
    ), attribution as (
      select c.id,c.name,c.channel,c.status,c.code,
        count(distinct e.session_key) filter (where e.event_type='signup_start') as signup_starts,
        count(distinct e.session_key) filter (where e.event_type='signup_complete') as signup_submissions
      from registered c left join public.founder_web_events e
        on e.source=c.channel and e.campaign=c.code
        and e.created_at>=now()-interval '30 days' and e.created_at<=now()
        and e.audience='athlete' and e.page_path='/athlete/signup.html'
        and e.event_type in ('signup_start','signup_complete')
      group by c.id,c.name,c.channel,c.status,c.code
    )
    select jsonb_build_object(
      'pilot',coalesce((select jsonb_agg(to_jsonb(pilot) order by pilot_slot) from pilot),'[]'::jsonb),
      'campaigns',coalesce((select jsonb_agg(to_jsonb(attribution) order by name,id) from attribution),'[]'::jsonb),
      'web_window_days',30,
      'outreach_delivery_enabled',false,
      'paid_attribution_available',false
    )
  );
end;
$$;
create or replace function public.mw_founder_acquisition_snapshot()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.mw_founder_acquisition_snapshot();
$$;
revoke all on function private.mw_founder_acquisition_snapshot() from public, anon, authenticated;
grant execute on function private.mw_founder_acquisition_snapshot() to authenticated;
revoke all on function public.mw_founder_acquisition_snapshot() from public, anon, authenticated;
grant execute on function public.mw_founder_acquisition_snapshot() to authenticated;
