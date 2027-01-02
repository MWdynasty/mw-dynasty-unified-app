begin;

-- A coach connected to an MW Evolve athlete is not a paid Coach member and is
-- not club staff.  This relationship is intentionally its own access class.
create table if not exists public.mw_evolve_coach_connections (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  coach_user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'active' check (status in ('pending','active','revoked')),
  permissions jsonb not null default '{"athlete_progression":true,"athlete_workouts":true,"athlete_notes":true,"athlete_calendar":true}'::jsonb,
  invited_at timestamptz not null default now(),
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (athlete_id, coach_user_id)
);

create index if not exists mw_evolve_coach_connections_coach_idx
  on public.mw_evolve_coach_connections (coach_user_id, status);
create index if not exists mw_evolve_coach_connections_athlete_idx
  on public.mw_evolve_coach_connections (athlete_id, status);

alter table public.mw_evolve_coach_connections enable row level security;
drop policy if exists mw_evolve_connections_owner_read on public.mw_evolve_coach_connections;
create policy mw_evolve_connections_owner_read on public.mw_evolve_coach_connections
  for select to authenticated using (
    coach_user_id = auth.uid() or exists (
      select 1 from public.athletes a where a.id = athlete_id and a.user_id = auth.uid()
    )
  );
drop policy if exists mw_evolve_connections_service_write on public.mw_evolve_coach_connections;
create policy mw_evolve_connections_service_write on public.mw_evolve_coach_connections
  for all to service_role using (true) with check (true);

-- This is the single server-verifiable flag used by coach access checks.
create or replace function public.mw_current_evolve_coach_connection()
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce((select jsonb_build_object(
    'connected', true, 'athlete_id', c.athlete_id,
    'permissions', c.permissions, 'status', c.status
  ) from public.mw_evolve_coach_connections c
  where c.coach_user_id = auth.uid() and c.status = 'active'
  order by c.accepted_at desc nulls last, c.created_at desc limit 1),
  jsonb_build_object('connected', false));
$$;
revoke all on function public.mw_current_evolve_coach_connection() from public, anon;
grant execute on function public.mw_current_evolve_coach_connection() to authenticated;

commit;
