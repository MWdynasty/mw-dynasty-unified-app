begin;

-- Universal pathway policy:
-- independent athlete -> MW Velocity
-- any active coach connection (Core, Intelligence, or Coach Velocity) -> MW Evolve
create or replace function public.mw_training_pathway() returns text
language sql stable security definer set search_path='' as $$
  select case
    when exists(
      select 1 from public.coach_assignments c
      where c.athlete_id=a.id and c.status='active'
    ) then 'external_coach'
    when exists(
      select 1 from private.mw_companion_enrollments e
      where e.athlete_id=a.id
    ) then 'external_coach'
    else 'independent'
  end
  from public.athletes a
  where a.id=private.mw_companion_owner()
$$;

-- Connected athletes are eligible for the Evolve shell without requiring an
-- individual Smart Entry membership. Their coach entitlement remains the
-- authority for what coach-side data is available.
create or replace function public.mw_companion_can_enroll() returns boolean
language sql stable security definer set search_path='' as $$
  select public.mw_companion_available()
    and coalesce(public.mw_training_pathway()='independent',false)
    and private.mw_companion_membership_eligible(public.mw_my_feature_access())
$$;

-- The owner check is shared by pathway functions. Coach-connected athletes
-- may enter Evolve, but they may not write self-authored external workouts.
create or replace function private.mw_require_companion_access() returns uuid
language plpgsql security definer set search_path='' as $$
declare
  owner_id uuid:=private.mw_companion_owner();
  access jsonb:=public.mw_my_feature_access();
  connected boolean;
begin
  connected:=exists(select 1 from public.coach_assignments c
                    where c.athlete_id=owner_id and c.status='active');
  perform 1 from public.athletes where id=owner_id for update;
  if owner_id is null or coalesce(access->>'has_access','false')<>'true'
     or (not connected and not private.mw_companion_membership_eligible(access)) then
    raise exception 'Eligible athlete access required' using errcode='42501';
  end if;
  return owner_id;
end $$;

create or replace function public.mw_enter_companion() returns text
language plpgsql security definer set search_path='' as $$
begin
  perform private.mw_require_companion_access();
  if not exists(select 1 from public.coach_assignments c
                join public.athletes a on a.id=c.athlete_id
                where a.id=private.mw_companion_owner() and c.status='active') then
    insert into private.mw_companion_enrollments(athlete_id)
      values(private.mw_companion_owner()) on conflict do nothing;
  end if;
  return 'external_coach';
end $$;

-- A connected athlete's training authority is the coach. Prevent stale athlete
-- tabs from creating independent program state, completions, evaluations, or
-- season plans after the connection is made.
create or replace function private.mw_guard_external_program() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists(select 1 from public.athletes where id=new.athlete_id and user_id=auth.uid()) then
    perform 1 from public.athletes where id=new.athlete_id for update;
    if exists(select from private.mw_companion_enrollments where athlete_id=new.athlete_id)
       or exists(select from public.coach_assignments where athlete_id=new.athlete_id and status='active') then
      raise exception 'Coach manages this athlete training program' using errcode='42501';
    end if;
  end if;
  return new;
end $$;

commit;
