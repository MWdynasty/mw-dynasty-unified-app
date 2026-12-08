-- Compatibility for environments created before trial-result metadata existed.
-- Safe to run after the benchmark workflow migration as well.
alter table public.athlete_prs add column if not exists mark_type text not null default 'unspecified';
alter table public.athlete_prs add column if not exists record_source text not null default 'athlete';
alter table public.athlete_prs add column if not exists approval_status text not null default 'self_reported';
alter table public.athlete_prs add column if not exists submitted_at timestamptz null;
alter table public.athlete_prs add column if not exists reviewed_at timestamptz null;
alter table public.athlete_prs add column if not exists reviewed_by uuid null;
alter table public.athlete_prs add column if not exists correction_note text null;

alter table public.athlete_prs drop constraint if exists athlete_prs_mark_type_check;
alter table public.athlete_prs add constraint athlete_prs_mark_type_check
  check (mark_type in ('race_pr','time_trial','unspecified'));
alter table public.athlete_prs drop constraint if exists athlete_prs_record_source_check;
alter table public.athlete_prs add constraint athlete_prs_record_source_check
  check (record_source in ('athlete','coach','coach_mus','meet_import'));
alter table public.athlete_prs drop constraint if exists athlete_prs_approval_status_check;
alter table public.athlete_prs add constraint athlete_prs_approval_status_check
  check (approval_status in ('self_reported','pending_coach_review','approved','rejected','verified'));

update public.athlete_prs
set approval_status = case when coalesce(verified,false) then 'verified' else 'self_reported' end
where approval_status is null or approval_status = 'self_reported';

create index if not exists athlete_prs_benchmark_review_idx
  on public.athlete_prs (athlete_id, approval_status, date_recorded desc);
