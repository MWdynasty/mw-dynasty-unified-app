create or replace function public.mw_founder_account_identity_snapshot(p_role text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_founder uuid := private.mw_authenticated_uid();
  v_role text := lower(trim(coalesce(p_role, '')));
  v_result jsonb;
begin
  if v_founder is null or v_role not in ('athlete', 'coach') or not exists (
    select 1
    from public.profiles owner_profile
    where owner_profile.user_id = v_founder
      and owner_profile.role in ('founder_owner'::public.mw_app_role, 'admin'::public.mw_app_role)
      and owner_profile.account_status = 'active'::public.mw_account_status
  ) then
    raise exception 'Founder access required' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'generated_at', now(),
    'items', coalesce(jsonb_agg(
      jsonb_build_object('user_id', p.user_id, 'email', u.email)
      order by p.created_at desc
    ), '[]'::jsonb)
  )
  into v_result
  from public.profiles p
  left join auth.users u on u.id = p.user_id
  where p.role::text = v_role;

  return coalesce(v_result, jsonb_build_object('generated_at', now(), 'items', '[]'::jsonb));
end;
$function$;

revoke all on function public.mw_founder_account_identity_snapshot(text) from public;
grant execute on function public.mw_founder_account_identity_snapshot(text) to authenticated;
