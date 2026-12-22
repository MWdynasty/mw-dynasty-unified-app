begin;

-- Enrollment grants Evolve access; the current dashboard is stored separately
-- so switching to Velocity never deletes an athlete's Evolve history.
create table private.mw_training_pathway_choices (
  athlete_id uuid primary key references public.athletes(id) on delete cascade,
  active_mode text not null check (active_mode in ('independent','external_coach')),
  updated_at timestamptz not null default now()
);
alter table private.mw_training_pathway_choices enable row level security;
revoke all on private.mw_training_pathway_choices from public, anon, authenticated;

insert into private.mw_training_pathway_choices(athlete_id,active_mode)
select athlete_id,'external_coach' from private.mw_companion_enrollments
on conflict (athlete_id) do nothing;

create or replace function public.mw_training_pathway() returns text language sql stable security definer set search_path='' as $$
  select case
    when exists(select from public.coach_assignments c where c.athlete_id=a.id and c.status='active') then 'coach_connected'
    when coalesce((select p.active_mode from private.mw_training_pathway_choices p where p.athlete_id=a.id),'independent')='external_coach' then 'external_coach'
    else 'independent'
  end
  from public.athletes a where a.id=private.mw_companion_owner()
$;

-- Evolve writes require both a valid Evolve entitlement and Evolve to be the
-- currently selected dashboard, preventing a stale screen from writing data.
create or replace function private.mw_require_companion_access() returns uuid language plpgsql security definer set search_path='' as $
declare owner_id uuid:=private.mw_companion_owner();
begin
  perform 1 from public.athletes where id=owner_id for update;
  if owner_id is null or not private.mw_companion_membership_eligible(public.mw_my_feature_access())
    or exists(select from public.coach_assignments where athlete_id=owner_id and status='active')
    or public.mw_training_pathway() is distinct from 'external_coach' then
    raise exception 'Select MW Evolve with an eligible independent athlete account to save coach-led training.' using errcode='42501';
  end if;
  return owner_id;
end $;

create or replace function public.mw_enter_companion() returns text language plpgsql security definer set search_path='' as $
declare aid uuid:=private.mw_companion_owner();
begin
  perform 1 from public.athletes where id=aid for update;
  if aid is null or not private.mw_companion_membership_eligible(public.mw_my_feature_access())
    or exists(select from public.coach_assignments where athlete_id=aid and status='active') then
    raise exception 'MW Evolve requires an eligible independent athlete account.' using errcode='42501';
  end if;
  insert into private.mw_companion_enrollments(athlete_id) values(aid) on conflict do nothing;
  insert into private.mw_training_pathway_choices(athlete_id,active_mode) values(aid,'external_coach')
    on conflict (athlete_id) do update set active_mode=excluded.active_mode,updated_at=now();
  return 'external_coach';
end $;

create or replace function public.mw_choose_training_mode(p_mode text,p_week integer,p_phase text)
returns text language plpgsql security definer set search_path='' as $$
declare aid uuid:=private.mw_companion_owner(); rec public.athlete_entry_assessments%rowtype;
begin
  perform 1 from public.athletes where id=aid for update;
  if aid is null or exists(select from public.coach_assignments where athlete_id=aid and status='active') then
    raise exception 'A coach-connected athlete uses the coach-linked MW Evolve view.' using errcode='42501';
  end if;
  if not public.mw_companion_available() then raise exception 'Pathway unavailable'; end if;
  select * into rec from public.athlete_entry_assessments where athlete_id=aid order by created_at desc,id desc limit 1;
  if p_mode='external_coach' then
    if rec.id is null then raise exception 'Complete Smart Entry before choosing MW Evolve.'; end if;
    if not exists(select from private.mw_companion_enrollments where athlete_id=aid)
      and not private.mw_companion_membership_eligible(public.mw_my_feature_access()) then
      raise exception 'MW Evolve requires an eligible independent athlete account.' using errcode='42501';
    end if;
    insert into private.mw_companion_enrollments(athlete_id) values(aid) on conflict do nothing;
  elsif p_mode is distinct from 'independent' then
    raise exception 'Choose MW Velocity or MW Evolve.';
  end if;
  insert into private.mw_training_pathway_choices(athlete_id,active_mode) values(aid,p_mode)
    on conflict (athlete_id) do update set active_mode=excluded.active_mode,updated_at=now();
  if p_mode='independent' then
    insert into private.mw_velocity_choices values(aid) on conflict do nothing;
  end if;
  return p_mode;
end $$;

-- The active choice, not retained Evolve access, controls Velocity writes.
create or replace function private.mw_guard_external_program() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if exists(select from public.athletes where id=new.athlete_id and user_id=auth.uid()) then
    perform 1 from public.athletes where id=new.athlete_id for update;
    if public.mw_training_pathway()='external_coach'
      and not exists(select from public.coach_assignments where athlete_id=new.athlete_id and status='active') then
      raise exception 'MW Evolve is selected. Switch to MW Velocity before changing the MW training program.' using errcode='42501';
    end if;
  end if;
  return new;
end $$;

-- Keep the legacy transition endpoint safe for an older cached iPhone build.
-- A failed reassessment rolls this upsert back, leaving Evolve selected.
create or replace function public.mw_return_to_velocity(p_external_ended boolean,p_week integer,p_phase text,p_event text,p_years integer,p_continuity integer,p_speed integer,p_race integer,p_lifting integer,p_health text)
returns jsonb language plpgsql security definer set search_path='' as $
declare aid uuid:=private.mw_companion_owner(); outcome jsonb;
begin
  perform 1 from public.athletes where id=aid for update;
  if aid is null or not exists(select from private.mw_companion_enrollments where athlete_id=aid) then
    raise exception 'Current MW Evolve pathway required' using errcode='22023';
  end if;
  if p_external_ended is distinct from true or p_health is distinct from 'clear' then
    raise exception 'Resolve the current training plan and health concerns before switching' using errcode='22023';
  end if;
  if num_nulls(p_week,p_phase,p_event,p_years,p_continuity,p_speed,p_race,p_lifting)>0 then
    raise exception 'Complete the transition assessment' using errcode='22023';
  end if;
  insert into private.mw_training_pathway_choices(athlete_id,active_mode) values(aid,'independent')
    on conflict (athlete_id) do update set active_mode=excluded.active_mode,updated_at=now();
  insert into private.mw_velocity_returns values(aid,now()) on conflict(athlete_id) do update set reassess_after=excluded.reassess_after;
  insert into public.athlete_program_state(athlete_id) values(aid) on conflict(athlete_id) do nothing;
  outcome:=public.mw_submit_smart_entry_v3(p_week,p_phase,p_event,p_years,p_continuity,p_speed,p_race,p_lifting,p_health);
  if outcome->>'locked' is distinct from 'false' or outcome->>'hold' is distinct from 'false' or outcome->>'review' is distinct from 'false' then
    raise exception 'Return needs coach review. MW Evolve remains selected.' using errcode='22023';
  end if;
  update public.athlete_program_state set track_tier='foundation',strength_tier='foundation',onboarding_assessment_completed_at=now() where athlete_id=aid;
  if not found then raise exception 'Program placement could not be verified' using errcode='22023'; end if;
  return outcome;
end $;

revoke all on function public.mw_training_pathway(), public.mw_choose_training_mode(text,integer,text) from public, anon;
grant execute on function public.mw_training_pathway(), public.mw_choose_training_mode(text,integer,text) to authenticated;
commit;
