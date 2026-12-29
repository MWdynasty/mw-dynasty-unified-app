CREATE OR REPLACE FUNCTION public.mw_get_performance_progression_history()
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := (select auth.uid());
  v_athlete uuid;
  v_week integer;
  v_speed jsonb := '[]'::jsonb;
  v_strength jsonb := '[]'::jsonb;
  v_completed integer := 0;
  v_missed integer := 0;
  v_incomplete integer := 0;
  v_scheduled integer := 0;
  v_week_missed integer := 0;
  v_week_incomplete integer := 0;
  v_last_activity date;
  v_days_since integer := 0;
  v_weeks integer := 0;
  v_strength_max jsonb := '[]'::jsonb;
  v_personal_records jsonb := '[]'::jsonb;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select a.id into v_athlete
  from public.athletes a
  where a.user_id = v_uid
  order by a.created_at
  limit 1;

  if v_athlete is null then
    return jsonb_build_object(
      'status', 'no_profile',
      'speed_history', '[]'::jsonb,
      'strength_history', '[]'::jsonb,
      'consistency', jsonb_build_object('completed_workouts', 0, 'missed_workouts', 0, 'incomplete_workouts', 0, 'scheduled_workouts', 0, 'program_weeks', 0)
    );
  end if;

  select s.current_week into v_week
  from public.athlete_program_state s
  where s.athlete_id = v_athlete;

  -- Preserve every saved rep and classify its intent. Tempo and technical
  -- sessions remain visible but are never eligible for speed PR comparisons.
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'recorded_at', q.recorded_at,
      'distance_m', q.distance_m,
      'time_seconds', q.time_seconds,
      'target_seconds', q.target_seconds,
      'target_min_seconds', q.target_min_seconds,
      'target_max_seconds', q.target_max_seconds,
      'pace_status', q.pace_status,
      'intent', q.mw_intent,
      'interpretation', q.mw_interpretation,
      'intent_group', q.intent_group,
      'speed_test_eligible', q.speed_test_eligible,
      'program_week', q.program_week,
      'program_day', q.program_day,
      'rep_number', q.rep_number,
      'workout_key', q.workout_key,
      'finalized', q.finalized, 'rep_total', q.rep_total, 'reps_on_target', q.reps_on_target,
      'timing_method',q.timing_source, 'actual_rest_seconds',q.actual_rest_seconds, 'source_program_week',q.source_program_week,
      'workout_cycle_id', q.workout_cycle_id
    ) order by q.recorded_at
  ), '[]'::jsonb)
  into v_speed
  from (
    select r.recorded_at, r.distance_m, r.time_seconds, r.target_seconds,
      r.target_min_seconds, r.target_max_seconds, r.pace_status,
      r.mw_intent, r.mw_interpretation, r.program_week, r.program_day,
      r.rep_number, r.workout_key, r.workout_cycle_id,r.timing_source,r.actual_rest_seconds,r.source_program_week,
      coalesce(c.completion_status='completed',false) as finalized,
      c.rep_total, c.reps_on_target,
      case
        when lower(coalesce(r.mw_intent, '') || ' ' || coalesce(r.mw_interpretation, ''))
          ~ '(technical|wicket|mechanic|drill|rhythm)' then 'technical'
        when lower(coalesce(r.mw_intent, '') || ' ' || coalesce(r.mw_interpretation, ''))
          ~ '(tempo|recovery|controlled|sub.?max)' then 'tempo'
        when lower(coalesce(r.mw_intent, '') || ' ' || coalesce(r.mw_interpretation, ''))
          ~ '(max.?velocity|maximum.?velocity|fly|flying)' then 'maximum_velocity'
        when lower(coalesce(r.mw_intent, '') || ' ' || coalesce(r.mw_interpretation, ''))
          ~ '(speed.?endurance|special.?endurance|split.?run)' then 'speed_endurance'
        when lower(coalesce(r.mw_intent, '') || ' ' || coalesce(r.mw_interpretation, ''))
          ~ '(acceleration|start)' then 'acceleration'
        when lower(coalesce(r.mw_intent, '') || ' ' || coalesce(r.mw_interpretation, ''))
          ~ '(competition|race|time.?trial|sprint.?test)' then 'competition'
        else 'unclassified'
      end as intent_group,
      lower(coalesce(r.mw_intent, '') || ' ' || coalesce(r.mw_interpretation, ''))
        ~ '(max.?velocity|maximum.?velocity|fly|flying|speed.?endurance|special.?endurance|split.?run|acceleration|start|competition|race|time.?trial|sprint.?test)'
        and lower(coalesce(r.mw_intent, '') || ' ' || coalesce(r.mw_interpretation, ''))
        !~ '(tempo|recovery|controlled|sub.?max|technical|wicket|mechanic|drill|rhythm)'
        as speed_test_eligible
    from public.athlete_practice_rep_results r
    left join public.workout_completions c
      on c.athlete_id=r.athlete_id and c.workout_key=r.workout_key
    where r.athlete_id = v_athlete
      and r.distance_m > 0
      and r.time_seconds > 0
      and lower(coalesce(r.result_status, '')) <> 'dnf'
    order by r.recorded_at desc
    limit 2000
  ) q;

  -- Staging may not yet have the strength history table. Dynamic SQL keeps this
  -- read-only RPC deployable there while returning full data in production.
  if pg_catalog.to_regclass('public.athlete_strength_session_logs') is not null then
    execute $sql$
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'recorded_at', q.recorded_at,
          'exercise', q.exercise_name,
          'weight', q.actual_load,
          'reps', q.reps_completed,
          'unit', coalesce(nullif(trim(q.weight_unit), ''), 'lb'),
          'estimated_1rm', round(q.actual_load * (1 + q.reps_completed / 30.0), 2),
          'program_week', q.program_week,
          'program_day', q.program_day,
          'set_number', q.set_number,
          'training_cycle_key', q.training_cycle_key
        ) order by q.recorded_at
      ), '[]'::jsonb)
      from (
        select l.recorded_at, l.exercise_name, l.actual_load, l.reps_completed,
          l.weight_unit, l.program_week, l.program_day, l.set_number,
          l.training_cycle_key
        from public.athlete_strength_session_logs l
        where l.athlete_id = $1
          and l.actual_load > 0
          and l.reps_completed between 1 and 12
          and nullif(trim(l.exercise_name), '') is not null
        order by l.recorded_at desc
        limit 2000
      ) q
    $sql$ into v_strength using v_athlete;
  end if;

  if pg_catalog.to_regclass('public.workout_completions') is not null then
    execute $sql$
      with latest_week as (
        select max(program_week) as program_week
        from public.workout_completions
        where athlete_id = $1
      )
      select
        count(*) filter (where completion_status = 'completed')::integer,
        count(*) filter (where lower(coalesce(completion_status,'')) in ('missed','absent'))::integer,
        count(*) filter (where lower(coalesce(completion_status,'')) in ('incomplete','started','partial'))::integer,
        count(*)::integer,
        count(*) filter (where lower(coalesce(completion_status,'')) in ('missed','absent') and program_week=(select program_week from latest_week))::integer,
        count(*) filter (where lower(coalesce(completion_status,'')) in ('incomplete','started','partial') and program_week=(select program_week from latest_week))::integer,
        count(distinct program_week) filter (where program_week between 1 and 41 and completion_status = 'completed')::integer
      from public.workout_completions
      where athlete_id = $1
    $sql$ into v_completed, v_missed, v_incomplete, v_scheduled, v_week_missed, v_week_incomplete, v_weeks using v_athlete;
  end if;

  if pg_catalog.to_regclass('public.workout_completions') is not null then
    execute $sql$
      select max(scheduled_date)::date
      from public.workout_completions
      where athlete_id = $1
        and lower(coalesce(completion_status,'')) in ('completed','incomplete','started','partial')
    $sql$ into v_last_activity using v_athlete;
  end if;
  if v_last_activity is not null then
    v_days_since := greatest(0, current_date - v_last_activity);
  end if;

  if pg_catalog.to_regclass('public.athlete_strength_max_history') is not null then
    begin
    execute $sql$
      select coalesce(jsonb_agg(jsonb_build_object(
        'recorded_at', h.recorded_at,
        'power_clean_max', h.power_clean_max,
        'front_squat_max', h.front_squat_max,
        'back_squat_max', h.back_squat_max,
        'deadlift_max', h.deadlift_max,
        'deadlift_type', h.deadlift_type,
        'weight_unit', h.weight_unit,
        'last_max_test', h.last_max_test,
        'change_source', h.change_source
      ) order by h.recorded_at), '[]'::jsonb)
      from public.athlete_strength_max_history h
      where h.athlete_id = $1
      limit 2000
    $sql$ into v_strength_max using v_athlete;
    exception when others then v_strength_max := '[]'::jsonb;
    end;
  end if;

  if pg_catalog.to_regclass('public.athlete_prs') is not null then
    begin
    execute $sql$
      select coalesce(jsonb_agg(jsonb_build_object(
        'event', p.event,
        'time_seconds', p.time_seconds,
        'date_recorded', p.date_recorded,
        'verified', p.verified,
        'timing_method', p.timing_method,
        'mark_type', p.mark_type,
        'approval_status', p.approval_status,'record_source',p.record_source,
        'record_status', case
          when p.approval_status in ('pending_coach_review','rejected') then p.approval_status
          when p.verified or p.approval_status in ('approved','verified') then 'verified'
          when p.approval_status = 'pending_coach_review' then 'pending_coach_review'
          when p.approval_status = 'rejected' then 'rejected'
          else 'self_reported'
        end,
        'graph_eligible', (p.verified or p.approval_status in ('approved','verified','self_reported'))
      ) order by p.date_recorded desc nulls last, p.event), '[]'::jsonb)
      from public.athlete_prs p
      where p.athlete_id = $1
        and p.time_seconds is not null
        and p.time_seconds > 0
      limit 2000
    $sql$ into v_personal_records using v_athlete;
    exception when others then v_personal_records := '[]'::jsonb;
    end;
  end if;

  return jsonb_build_object(
    'status', 'ok',
    'current_week', v_week,
    'speed_history', v_speed,
    'strength_history', v_strength,
    'strength_max_history', v_strength_max,
    'personal_records', v_personal_records,
    'consistency', jsonb_build_object(
      'completed_workouts', coalesce(v_completed, 0),
      'missed_workouts', coalesce(v_missed, 0),
      'incomplete_workouts', coalesce(v_incomplete, 0),
      'scheduled_workouts', coalesce(v_scheduled, 0),
      'weekly_missed_workouts', coalesce(v_week_missed, 0),
      'weekly_incomplete_workouts', coalesce(v_week_incomplete, 0),
      'last_activity_date', v_last_activity,
      'days_since_activity', coalesce(v_days_since, 0),
      'program_weeks', coalesce(v_weeks, 0)
    )
  );
end
$function$
;
