-- Fix the deployed progression RPC's dynamic workout-completion query.
-- The query uses $1 and must bind the authenticated athlete id.
do $fix$
declare
  definition text;
begin
  select pg_get_functiondef('public.mw_get_performance_progression_history()'::regprocedure)
    into definition;
  definition := replace(
    definition,
    '$sql$ into v_completed, v_missed, v_incomplete, v_scheduled, v_week_missed, v_week_incomplete, v_weeks;',
    '$sql$ into v_completed, v_missed, v_incomplete, v_scheduled, v_week_missed, v_week_incomplete, v_weeks using v_athlete;'
  );
  if definition = pg_get_functiondef('public.mw_get_performance_progression_history()'::regprocedure) then
    raise exception 'Progression RPC fix target not found';
  end if;
  execute definition;
end
$fix$;
