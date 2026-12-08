-- Coach-connected athlete entries remain visible to that athlete as pending,
-- but cannot create an official graph point until a coach approves them.
create or replace function public.mw_get_athlete_progression_records()
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_athlete uuid;
  v_history jsonb := '[]'::jsonb;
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
    return jsonb_build_object('strength_max_history','[]'::jsonb,'personal_records','[]'::jsonb);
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

  select coalesce(jsonb_agg(jsonb_build_object(
    'event', q.event,
    'time_seconds', q.time_seconds,
    'date_recorded', q.date_recorded,
    'verified', q.verified,
    'timing_method', q.timing_method,
    'mark_type', q.mark_type,
    'record_status', case
      when q.verified or q.approval_status in ('approved','verified') then 'verified'
      when q.approval_status = 'pending_coach_review' then 'pending_coach_review'
      when q.approval_status = 'rejected' then 'rejected'
      else 'self_reported'
    end,
    'graph_eligible', (q.verified or q.approval_status in ('approved','verified','self_reported'))
  ) order by q.date_recorded nulls last, q.event), '[]'::jsonb)
  into v_personal_records
  from (
    select p.event, p.time_seconds, p.date_recorded, p.verified, p.timing_method,
      p.mark_type, p.approval_status
    from public.athlete_prs p
    where p.athlete_id = v_athlete
      and p.time_seconds is not null
      and p.time_seconds > 0
    order by p.date_recorded desc nulls last
    limit 2000
  ) q;

  return jsonb_build_object('strength_max_history',v_history,'personal_records',v_personal_records);
end
$function$;

revoke all on function public.mw_get_athlete_progression_records() from public;
revoke all on function public.mw_get_athlete_progression_records() from anon;
grant execute on function public.mw_get_athlete_progression_records() to authenticated;
