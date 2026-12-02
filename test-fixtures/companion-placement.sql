create table public.athlete_program_state(athlete_id uuid primary key,current_week int,current_day int,current_phase int,starting_week int,start_date date, program_status public.mw_program_status,program_version text,updated_at timestamptz,track_tier text,strength_tier text,onboarding_assessment_completed_at timestamptz);
create table public.athlete_entry_assessments(id uuid primary key default gen_random_uuid(),athlete_id uuid,season_week int,season_phase text,readiness_phase text,assigned_phase text,assigned_week int,status text,next_checkpoint text,confidence text,event_group text,assessment_data jsonb,created_at timestamptz default now());
create table public.athlete_season_plans(id uuid,athlete_id uuid,plan_status text);
create table public.workout_completions(athlete_id uuid);
create function private.mw_athlete_feature_enabled(text) returns boolean language sql as $$select (public.mw_my_feature_access()->>$1)::boolean$$;

create table public.athlete_strength_checkins(athlete_id uuid);
create table public.athlete_strength_session_logs(athlete_id uuid);
create table public.athlete_practice_rep_results(athlete_id uuid);
grant insert on public.athlete_strength_checkins, public.athlete_strength_session_logs, public.athlete_practice_rep_results to authenticated;
