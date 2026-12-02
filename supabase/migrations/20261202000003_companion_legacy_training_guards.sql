begin;
create trigger mw_external_strength_completion_guard before insert or update on public.athlete_strength_checkins
  for each row execute function private.mw_guard_external_program();
create trigger mw_external_strength_session_guard before insert or update on public.athlete_strength_session_logs
  for each row execute function private.mw_guard_external_program();
create trigger mw_external_practice_rep_guard before insert or update on public.athlete_practice_rep_results
  for each row execute function private.mw_guard_external_program();
commit;
