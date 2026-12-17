-- Performance control layer: measurable SLOs for screen, API, sync, and release health.
create table if not exists public.performance_slo_registry (
  metric_key text primary key,
  display_name text not null,
  domain text not null check (domain in ('screen','api','sync','reliability','release')),
  target_value numeric not null,
  warning_value numeric not null,
  unit text not null,
  direction text not null check (direction in ('lower_is_better','higher_is_better')),
  measurement_window text not null default 'rolling_24h',
  enabled boolean not null default true,
  last_value numeric,
  last_measured_at timestamptz,
  status text not null default 'unknown' check (status in ('healthy','warning','failing','unknown')),
  evidence jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.performance_slo_registry enable row level security;
drop policy if exists performance_slo_registry_service_role on public.performance_slo_registry;
create policy performance_slo_registry_service_role on public.performance_slo_registry
  for all to service_role using (true) with check (true);

insert into public.performance_slo_registry
  (metric_key,display_name,domain,target_value,warning_value,unit,direction,evidence)
values
  ('screen.first_contentful_paint','First contentful paint','screen',1800,2500,'ms','lower_is_better','{"source":"release_performance_tests"}'),
  ('screen.interaction_ready','Interaction-ready screen time','screen',2500,4000,'ms','lower_is_better','{"source":"button_wiring_and_navigation_tests"}'),
  ('api.p95_latency','API p95 latency','api',500,1000,'ms','lower_is_better','{"source":"launch_diagnostics"}'),
  ('api.error_rate','API error rate','api',1,3,'percent','lower_is_better','{"source":"launch_diagnostics"}'),
  ('sync.freshness','Authoritative sync freshness','sync',60,180,'seconds','lower_is_better','{"source":"sync_integrity_worker"}'),
  ('sync.drift_rate','Sync drift rate','sync',0.5,2,'percent','lower_is_better','{"source":"sync_integrity_worker"}'),
  ('reliability.retry_rate','Retry rate','reliability',2,5,'percent','lower_is_better','{"source":"retry_and_circuit_breaker_evidence"}'),
  ('release.regression_pass_rate','Regression pass rate','release',100,98,'percent','higher_is_better','{"source":"repository_test_suite"}')
on conflict (metric_key) do update set
  target_value=excluded.target_value,
  warning_value=excluded.warning_value,
  unit=excluded.unit,
  evidence=excluded.evidence,
  updated_at=now();
