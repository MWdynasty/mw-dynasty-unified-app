-- Founder-only growth reporting. Counts access, not revenue or paid accounts.
create or replace function private.mw_founder_growth_membership_snapshot()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if private.mw_authenticated_uid() is distinct from auth.uid() or auth.uid() is null
    or private.mw_is_founder() is not true
    or not exists (select 1 from public.profiles p
      where p.user_id = auth.uid() and p.role::text = 'founder_owner' and p.account_status::text = 'active') then
    raise exception 'Founder access required' using errcode = '42501';
  end if;
  return (
    with current_access as (
      select distinct e.user_id, e.plan_code
      from public.membership_entitlements e
      where e.user_id is not null
        and e.status in ('active', 'trialing', 'cancelled')
        and e.access_starts_at <= now()
        and (e.access_ends_at is null or e.access_ends_at > now())
    ), by_plan as (
      select plan_code, count(*) as member_count
      from current_access
      where plan_code is not null
      group by plan_code
    )
    select jsonb_build_object(
      'unique_members', (select count(distinct user_id) from current_access),
      'by_plan', coalesce((select jsonb_agg(jsonb_build_object(
        'plan_code', plan_code, 'count', member_count
      ) order by plan_code) from by_plan), '[]'::jsonb)
    )
  );
end;
$$;
create or replace function public.mw_founder_growth_membership_snapshot()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.mw_founder_growth_membership_snapshot();
$$;
revoke all on function private.mw_founder_growth_membership_snapshot() from public, anon, authenticated;
grant execute on function private.mw_founder_growth_membership_snapshot() to authenticated;
revoke all on function public.mw_founder_growth_membership_snapshot() from public, anon, authenticated;
grant execute on function public.mw_founder_growth_membership_snapshot() to authenticated;
