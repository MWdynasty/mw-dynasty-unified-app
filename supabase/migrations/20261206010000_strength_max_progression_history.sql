-- Expose an athlete's own strength max history to the Progression screen.
create or replace function public.mw_get_strength_max_progression_history()
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_athlete uuid;
  v_history jsonb := '[]'::jsonb;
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
    return '[]'::jsonb;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'recorded_at', q.recorded_at,
    'power_clean_max', q.power_clean_max,
    'front_squat_max', q.front_squat_max,
    'back_squat_max', q.back_squat_max,
    'deadlift_max', q.deadlift_max,
    'deadlift_type', q.deadlift_type,
    'weight_unit', q.weight_unit,
    'last_max_test', q.last_max_test,
    'change_source', q.change_source
  ) order by q.recorded_at), '[]'::jsonb)
  into v_history
  from (
    select h.recorded_at, h.power_clean_max, h.front_squat_max,
      h.back_squat_max, h.deadlift_max, h.deadlift_type, h.weight_unit,
      h.last_max_test, h.change_source
    from public.athlete_strength_max_history h
    where h.athlete_id = v_athlete
    order by h.recorded_at desc
    limit 2000
  ) q;

  return v_history;
end
$function$;

revoke all on function public.mw_get_strength_max_progression_history() from public;
revoke all on function public.mw_get_strength_max_progression_history() from anon;
grant execute on function public.mw_get_strength_max_progression_history() to authenticated;
