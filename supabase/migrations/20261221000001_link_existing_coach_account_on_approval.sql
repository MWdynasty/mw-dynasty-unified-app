-- Resolve a previously provisioned Auth account by email for server-side Coach approval.
-- This function is intentionally callable only by service_role from the authenticated Edge Function.
create or replace function public.mw_internal_find_auth_user_by_email(p_email text)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select u.id
  from auth.users u
  where lower(u.email) = lower(trim(p_email))
  limit 1;
$$;

revoke all on function public.mw_internal_find_auth_user_by_email(text) from public, anon, authenticated;
grant execute on function public.mw_internal_find_auth_user_by_email(text) to service_role;
