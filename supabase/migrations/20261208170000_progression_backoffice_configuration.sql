-- Coach-owned progression back office.
-- The configuration is intentionally separate from athlete dashboards so coaches
-- can bring their own program without exposing internal decision rules to athletes.
create table if not exists public.progression_backoffice_configs (
  id uuid primary key default gen_random_uuid(),
  coach_user_id uuid not null unique,
  mode text not null default 'observation'
    check (mode in ('mw_program','coach_defined','guided_setup','observation','external_companion')),
  config jsonb not null default '{}'::jsonb,
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.progression_benchmark_assignments (
  id uuid primary key default gen_random_uuid(),
  config_id uuid not null references public.progression_backoffice_configs(id) on delete cascade,
  athlete_id uuid null,
  event text null,
  benchmark_kind text not null,
  phase_code text not null check (phase_code in ('foundation','pre_competition','competition','peak')),
  checkpoint_code text not null,
  window_start_week integer null check (window_start_week between 1 and 41),
  window_end_week integer null check (window_end_week between 1 and 41),
  scheduled_for date null,
  required boolean not null default false,
  status text not null default 'scheduled'
    check (status in ('scheduled','completed','missing','waived','superseded')),
  coach_notes text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (window_end_week is null or window_start_week is null or window_end_week >= window_start_week)
);

create table if not exists public.progression_config_audit (
  id uuid primary key default gen_random_uuid(),
  config_id uuid not null references public.progression_backoffice_configs(id) on delete cascade,
  actor_user_id uuid not null,
  action text not null check (action in ('created','updated','checkpoint_created','checkpoint_updated')),
  before_config jsonb null,
  after_config jsonb null,
  created_at timestamptz not null default now()
);

alter table public.progression_backoffice_configs enable row level security;
alter table public.progression_benchmark_assignments enable row level security;
alter table public.progression_config_audit enable row level security;

drop policy if exists "coach owns progression configuration" on public.progression_backoffice_configs;
create policy "coach owns progression configuration"
  on public.progression_backoffice_configs
  for all to authenticated
  using (coach_user_id = (select auth.uid()))
  with check (coach_user_id = (select auth.uid()));

drop policy if exists "coach owns progression checkpoints" on public.progression_benchmark_assignments;
create policy "coach owns progression checkpoints"
  on public.progression_benchmark_assignments
  for all to authenticated
  using (config_id in (select id from public.progression_backoffice_configs where coach_user_id = (select auth.uid())))
  with check (config_id in (select id from public.progression_backoffice_configs where coach_user_id = (select auth.uid())));

drop policy if exists "coach writes progression configuration audit" on public.progression_config_audit;
create policy "coach writes progression configuration audit"
  on public.progression_config_audit
  for insert to authenticated
  with check (
    actor_user_id = (select auth.uid())
    and config_id in (select id from public.progression_backoffice_configs where coach_user_id = (select auth.uid()))
  );

drop policy if exists "coach reads progression configuration audit" on public.progression_config_audit;
create policy "coach reads progression configuration audit"
  on public.progression_config_audit
  for select to authenticated
  using (config_id in (select id from public.progression_backoffice_configs where coach_user_id = (select auth.uid())));

grant select, insert, update, delete on public.progression_backoffice_configs to authenticated;
grant select, insert, update, delete on public.progression_benchmark_assignments to authenticated;
grant select, insert on public.progression_config_audit to authenticated;
