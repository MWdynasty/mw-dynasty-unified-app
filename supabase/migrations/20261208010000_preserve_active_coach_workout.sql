begin;

-- Preserve an athlete's active incomplete workout when coach roster refresh
-- recalculates calendar position. Coach timing must complete the same workout
-- the athlete started, not silently move the athlete to another week/day.
create or replace function private.mw_preserve_active_workout_position()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_week integer;
  v_day integer;
begin
  if new.season_plan_id is not null then
    select wc.program_week, wc.program_day
      into v_week, v_day
    from public.workout_completions wc
    where wc.athlete_id = new.athlete_id
      and wc.season_plan_id = new.season_plan_id
      and wc.completion_status = 'incomplete'
    order by wc.last_activity_at desc nulls last, wc.created_at desc
    limit 1;
  else
    select wc.program_week, wc.program_day
      into v_week, v_day
    from public.workout_completions wc
    where wc.athlete_id = new.athlete_id
      and wc.season_plan_id is null
      and wc.completion_status = 'incomplete'
    order by wc.last_activity_at desc nulls last, wc.created_at desc
    limit 1;
  end if;

  if v_week is not null and v_day is not null then
    new.current_week := v_week;
    new.current_day := v_day;
  end if;
  return new;
end
$function$;

drop trigger if exists mw_preserve_active_workout_position
on public.athlete_program_state;

create trigger mw_preserve_active_workout_position
before update of current_week, current_day
on public.athlete_program_state
for each row
execute function private.mw_preserve_active_workout_position();

revoke all on function private.mw_preserve_active_workout_position() from public, anon, authenticated;

commit;
