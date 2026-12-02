create function private.mw_companion_membership_eligible(access jsonb) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(access @> '{"has_access":true,"smart_entry":true,"mw_training_system":true}' and
 ((access->>'access_mode')='individual_full' or ((access->>'access_mode')='internal_test' and exists(select from private.mw_companion_pilot_users where user_id=auth.uid()))),false)
$$;
revoke all on function private.mw_companion_membership_eligible(jsonb) from public,anon,authenticated;
create function public.mw_companion_can_enroll() returns boolean language sql stable security definer set search_path='' as $$
 select public.mw_companion_available() and coalesce(public.mw_training_pathway()='independent',false) and private.mw_companion_membership_eligible(public.mw_my_feature_access())
$$;
revoke all on function public.mw_companion_can_enroll() from public,anon;
grant execute on function public.mw_companion_can_enroll() to authenticated;
create or replace function private.mw_require_companion_access() returns uuid language plpgsql security definer set search_path='' as $$
declare owner_id uuid:=private.mw_companion_owner();
begin
 perform 1 from public.athletes where id=owner_id for update;
 if owner_id is null or not private.mw_companion_membership_eligible(public.mw_my_feature_access())
    or exists(select from public.coach_assignments where athlete_id=owner_id and status='active') then
   raise exception 'Eligible independent athlete account required' using errcode='42501';
 end if;
 return owner_id;
end $$;
