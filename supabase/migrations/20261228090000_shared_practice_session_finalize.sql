begin;

-- The finalized workout row is the shared receipt consumed by Practice Mode,
-- Today's Session, coach views, and Progression. Keep the older pace columns for
-- compatibility, but expose unambiguous canonical totals as well.
alter table public.workout_completions
  add column if not exists rep_total integer,
  add column if not exists reps_on_target integer;

create or replace function public.mw_finalize_athlete_practice_session(
  p_athlete_id uuid,
  p_workout_key text,
  p_program_week integer,
  p_program_day integer,
  p_season_plan_id uuid default null,
  p_workout_cycle_id uuid default null,
  p_source_program_week integer default null,
  p_reps jsonb default '[]'::jsonb,
  p_finalize boolean default true,
  p_expected_total integer default null
)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_total integer := 0;
  v_hit integer := 0;
  v_expected integer := greatest(coalesce(p_expected_total,0),0);
  v_first timestamptz;
  v_last timestamptz;
  v_status text;
  v_key text;
begin
  if v_uid is null or p_athlete_id is null or v_uid <> p_athlete_id then
    raise exception 'Athlete session access required' using errcode='42501';
  end if;
  if p_program_week not between 1 and 41 or p_program_day not between 1 and 7 then
    raise exception 'Invalid program position';
  end if;
  if jsonb_typeof(p_reps) is distinct from 'array' then
    raise exception 'Rep payload must be an array';
  end if;
  if jsonb_array_length(p_reps)>60 then
    raise exception 'Too many reps in one session';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_athlete_id::text || '|' || p_workout_key,0)
  );

  -- Accept the canonical key and the two historical keys already supported by
  -- the app. The row's existing identity is preserved; this function never
  -- rewrites unrelated workout/progression records.
  v_key := p_workout_key;
  insert into public.athlete_practice_rep_results(
    athlete_id,workout_key,program_week,program_day,rep_number,distance_m,
    time_seconds,target_seconds,pace_status,recorded_at,season_plan_id,
    workout_cycle_id,source_program_week,mw_intent,mw_interpretation,result_status
  )
  select
    p_athlete_id,v_key,p_program_week,p_program_day,x.rep_number,x.distance_m,
    x.time_seconds,x.target_seconds,
    case when x.pace_status in ('on_pace','outside_target','timed') then x.pace_status else 'timed' end,
    coalesce(x.recorded_at,now()),p_season_plan_id,p_workout_cycle_id,
    coalesce(p_source_program_week,p_program_week),x.mw_intent,x.mw_interpretation,
    case when x.result_status in ('finished','dnf','manual') then x.result_status else 'finished' end
  from jsonb_to_recordset(p_reps) as x(
    rep_number integer,distance_m integer,time_seconds numeric,target_seconds numeric,
    pace_status text,recorded_at timestamptz,mw_intent text,mw_interpretation text,result_status text
  )
  where x.rep_number is not null and x.rep_number between 1 and 60
    and x.time_seconds is not null and x.time_seconds > 0
  on conflict (athlete_id,workout_key,rep_number)
  do update set
    program_week=excluded.program_week,
    program_day=excluded.program_day,
    distance_m=coalesce(excluded.distance_m,public.athlete_practice_rep_results.distance_m),
    time_seconds=excluded.time_seconds,
    target_seconds=excluded.target_seconds,
    pace_status=excluded.pace_status,
    recorded_at=excluded.recorded_at,
    season_plan_id=coalesce(excluded.season_plan_id,public.athlete_practice_rep_results.season_plan_id),
    workout_cycle_id=coalesce(excluded.workout_cycle_id,public.athlete_practice_rep_results.workout_cycle_id),
    source_program_week=excluded.source_program_week,
    mw_intent=coalesce(excluded.mw_intent,public.athlete_practice_rep_results.mw_intent),
    mw_interpretation=excluded.mw_interpretation,
    result_status=excluded.result_status;

  select count(*) filter (where coalesce(result_status,'finished') <> 'dnf' and time_seconds > 0)::integer,
         count(*) filter (where pace_status='on_pace' and coalesce(result_status,'finished') <> 'dnf')::integer,
         min(recorded_at),max(recorded_at)
    into v_total,v_hit,v_first,v_last
  from public.athlete_practice_rep_results
  where athlete_id=p_athlete_id and workout_key=v_key;

  v_status := case
    when p_finalize and (v_expected=0 or v_total>=v_expected) then 'completed'
    when v_total>0 then 'incomplete'
    else 'in_progress'
  end;

  insert into public.workout_completions(
    athlete_id,program_week,program_day,workout_key,completion_status,
    completed_at,started_at,last_activity_at,pace_check_status,pace_reps_total,
    pace_reps_hit,rep_total,reps_on_target,performance_checked_at,
    season_plan_id,workout_cycle_id,source_program_week
  ) values (
    p_athlete_id,p_program_week,p_program_day,v_key,v_status,
    case when v_status='completed' then coalesce(v_last,now()) else null end,
    coalesce(v_first,now()),coalesce(v_last,now()),
    case when v_total=0 then 'not_applicable' when v_expected=0 or v_hit=v_total then 'all' when v_hit=0 then 'none' else 'some' end,
    nullif(v_total,0),nullif(v_hit,0),v_total,v_hit,
    case when v_total>0 then now() else null end,
    p_season_plan_id,p_workout_cycle_id,coalesce(p_source_program_week,p_program_week)
  ) on conflict (athlete_id,workout_key) do update set
    program_week=excluded.program_week,
    program_day=excluded.program_day,
    completion_status=case when excluded.completion_status='completed' then 'completed' else public.workout_completions.completion_status end,
    completed_at=case when excluded.completion_status='completed' then coalesce(public.workout_completions.completed_at,excluded.completed_at) else public.workout_completions.completed_at end,
    started_at=coalesce(public.workout_completions.started_at,excluded.started_at),
    last_activity_at=excluded.last_activity_at,
    pace_check_status=excluded.pace_check_status,
    pace_reps_total=excluded.pace_reps_total,
    pace_reps_hit=excluded.pace_reps_hit,
    rep_total=excluded.rep_total,
    reps_on_target=excluded.reps_on_target,
    performance_checked_at=excluded.performance_checked_at,
    season_plan_id=coalesce(excluded.season_plan_id,public.workout_completions.season_plan_id),
    workout_cycle_id=coalesce(excluded.workout_cycle_id,public.workout_completions.workout_cycle_id),
    source_program_week=excluded.source_program_week;

  return jsonb_build_object('ok',true,'workout_key',v_key,'status',v_status,
    'rep_total',v_total,'reps_on_target',v_hit,'pace_reps_total',v_total,
    'pace_reps_hit',v_hit,'finalized',v_status='completed');
end
$function$;

revoke all on function public.mw_finalize_athlete_practice_session(uuid,text,integer,integer,uuid,uuid,integer,jsonb,boolean,integer) from public,anon;
grant execute on function public.mw_finalize_athlete_practice_session(uuid,text,integer,integer,uuid,uuid,integer,jsonb,boolean,integer) to authenticated;

commit;
