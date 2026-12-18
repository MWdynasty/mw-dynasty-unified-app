-- The canonical performance progression RPC now includes sprint, strength, PR, attendance, and inactivity data.
-- Remove the superseded secondary athlete progression RPC so clients cannot diverge.
drop function if exists public.mw_get_athlete_progression_records();
