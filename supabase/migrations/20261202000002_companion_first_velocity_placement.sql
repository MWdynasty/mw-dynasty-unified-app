begin;
create or replace function public.mw_return_to_velocity(p_external_ended boolean,p_week integer,p_phase text,p_event text,p_years integer,p_continuity integer,p_speed integer,p_race integer,p_lifting integer,p_health text)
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
  insert into public.athlete_program_state(athlete_id) values(aid) on conflict(athlete_id) do nothing;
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
