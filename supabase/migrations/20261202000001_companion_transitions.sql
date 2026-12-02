begin;
create table private.mw_velocity_returns (
  athlete_id uuid primary key references public.athletes(id) on delete cascade,
  reassess_after timestamptz not null
);
alter table private.mw_velocity_returns enable row level security;
revoke all on private.mw_velocity_returns from public,authenticated,anon;

-- Reuse the installed Smart Entry assessment. Preserve local schema revisions
-- and the existing assessment lock for everyone outside a reassessment.
do $migration$
declare
  definition text:=pg_get_functiondef('public.mw_submit_smart_entry_v3(integer,text,text,integer,integer,integer,integer,integer,text)'::regprocedure);
  anchor text:='where athlete_id=v_athlete' || chr(10) || '  order by created_at desc';
begin
  if position(anchor in definition)=0 then raise exception 'Review installed Smart Entry definition'; end if;
  execute replace(definition,anchor,
    'where athlete_id=v_athlete and created_at >= coalesce((select reassess_after from private.mw_velocity_returns where athlete_id=v_athlete), ''-infinity''::timestamptz)' || chr(10) || '  order by created_at desc');
end $migration$;

create function private.mw_guard_external_program() returns trigger language plpgsql security definer set search_path='' as $$
begin
  -- Serialize self-service writes with pathway changes, including stale tabs.
  if exists(select from public.athletes where id=new.athlete_id and user_id=auth.uid()) then
    perform 1 from public.athletes where id=new.athlete_id for update;
    if exists(select from private.mw_companion_enrollments where athlete_id=new.athlete_id)
      and not exists(select from public.coach_assignments where athlete_id=new.athlete_id and status='active') then
      raise exception 'External coach manages this athlete training program' using errcode='42501';
    end if;
  end if;
  return new;
end $$;
revoke all on function private.mw_guard_external_program() from public,authenticated,anon;
create trigger mw_external_program_guard before insert or update on public.athlete_program_state for each row execute function private.mw_guard_external_program();
create trigger mw_external_completion_guard before insert or update on public.workout_completions for each row execute function private.mw_guard_external_program();
create trigger mw_external_entry_guard before insert or update on public.athlete_entry_assessments for each row execute function private.mw_guard_external_program();
create trigger mw_external_season_guard before insert or update on public.athlete_season_plans for each row execute function private.mw_guard_external_program();

create function public.mw_return_to_velocity(p_external_ended boolean,p_week integer,p_phase text,p_event text,p_years integer,p_continuity integer,p_speed integer,p_race integer,p_lifting integer,p_health text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare aid uuid:=private.mw_require_companion_access(); outcome jsonb;
begin
  if p_external_ended is distinct from true or p_health is distinct from 'clear' then
    raise exception 'Resolve the current training plan and health concerns before switching' using errcode='22023';
  end if;
  if num_nulls(p_week,p_phase,p_event,p_years,p_continuity,p_speed,p_race,p_lifting)>0 then
    raise exception 'Complete the transition assessment' using errcode='22023';
  end if;
  delete from private.mw_companion_enrollments where athlete_id=aid;
  if not found then raise exception 'Current external pathway required' using errcode='22023'; end if;
  insert into private.mw_velocity_returns values(aid,now()) on conflict(athlete_id) do update set reassess_after=excluded.reassess_after;
  outcome:=public.mw_submit_smart_entry_v3(p_week,p_phase,p_event,p_years,p_continuity,p_speed,p_race,p_lifting,p_health);
  if outcome->>'locked' is distinct from 'false' or outcome->>'hold' is distinct from 'false' or outcome->>'review' is distinct from 'false' then
    raise exception 'Return needs coach review. Your current pathway is still active.' using errcode='22023';
  end if;
  update public.athlete_program_state set track_tier='foundation',strength_tier='foundation',onboarding_assessment_completed_at=now() where athlete_id=aid;
  if not found then raise exception 'Program placement could not be verified' using errcode='22023'; end if;
  return outcome;
end $$;
revoke all on function public.mw_return_to_velocity(boolean,integer,text,text,integer,integer,integer,integer,integer,text) from public,anon;
grant execute on function public.mw_return_to_velocity(boolean,integer,text,text,integer,integer,integer,integer,integer,text) to authenticated;
commit;
