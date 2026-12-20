begin;

-- A founder may own an athlete profile for production QA. This grants no access
-- to founder-only accounts without an active athlete profile.
create or replace function private.mw_companion_owner() returns uuid language sql stable security definer set search_path='' as $$
  select a.id
  from public.athletes a
  join public.profiles p on p.user_id=a.user_id
  where a.user_id=auth.uid()
    and p.role in ('athlete','founder_owner')
    and p.account_status='active'
    and public.mw_current_session_active()
$$;
revoke all on function private.mw_companion_owner() from public, anon, authenticated;

commit;
