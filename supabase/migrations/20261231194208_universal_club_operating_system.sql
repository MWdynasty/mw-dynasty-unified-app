-- Issue #307: universal club-ready operating system foundation.
-- Additive, account-agnostic, and safe to apply repeatedly.

create table if not exists public.mw_clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  timezone text not null default 'America/Chicago',
  status text not null default 'active' check (status in ('active','archived')),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.mw_club_staff (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.mw_clubs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'assistant_coach' check (role in ('club_owner','head_coach','assistant_coach','staff')),
  athlete_group_ids uuid[] not null default '{}',
  event_groups text[] not null default '{}',
  permissions jsonb not null default '{}'::jsonb,
  status text not null default 'invited' check (status in ('invited','active','revoked')),
  invited_by uuid references auth.users(id) on delete set null,
  invited_at timestamptz not null default now(),
  accepted_at timestamptz,
  revoked_at timestamptz,
  unique (club_id, user_id)
);

alter table public.coach_calendar_events
  add column if not exists club_id uuid references public.mw_clubs(id) on delete set null,
  add column if not exists audience_type text not null default 'group',
  add column if not exists audience_ids uuid[] not null default '{}',
  add column if not exists details jsonb not null default '{}'::jsonb,
  add column if not exists change_version integer not null default 1,
  add column if not exists imported_source text,
  add column if not exists reminder_policy jsonb not null default '{}'::jsonb;

alter table public.coach_calendar_events drop constraint if exists coach_calendar_events_audience_type_check;
alter table public.coach_calendar_events add constraint coach_calendar_events_audience_type_check
  check (audience_type in ('club','group','athlete','staff'));

create table if not exists public.mw_club_action_audit (
  id uuid primary key default gen_random_uuid(),
  club_id uuid references public.mw_clubs(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  action_type text not null,
  idempotency_key text,
  status text not null check (status in ('completed','partial','failed','awaiting_confirmation')),
  affected_scope jsonb not null default '{}'::jsonb,
  result jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (actor_user_id, idempotency_key)
);

create index if not exists mw_club_staff_user_idx on public.mw_club_staff(user_id, status);
create index if not exists mw_club_calendar_idx on public.coach_calendar_events(club_id, starts_at);
create index if not exists mw_club_audit_club_created_idx on public.mw_club_action_audit(club_id, created_at desc);

alter table public.mw_clubs enable row level security;
alter table public.mw_club_staff enable row level security;
alter table public.mw_club_action_audit enable row level security;

grant select, insert, update on public.mw_clubs to authenticated;
grant select, insert, update, delete on public.mw_club_staff to authenticated;
grant select, insert on public.mw_club_action_audit to authenticated;

drop policy if exists "club members can read club" on public.mw_clubs;
create policy "club members can read club" on public.mw_clubs for select to authenticated
using (exists (select 1 from public.mw_club_staff s where s.club_id=mw_clubs.id and s.user_id=auth.uid() and s.status in ('invited','active')));

drop policy if exists "club leaders manage club" on public.mw_clubs;
create policy "club leaders manage club" on public.mw_clubs for all to authenticated
using (created_by=auth.uid() or exists (select 1 from public.mw_club_staff s where s.club_id=mw_clubs.id and s.user_id=auth.uid() and s.role in ('club_owner','head_coach') and s.status='active'))
with check (created_by=auth.uid() or exists (select 1 from public.mw_club_staff s where s.club_id=mw_clubs.id and s.user_id=auth.uid() and s.role in ('club_owner','head_coach') and s.status='active'));

drop policy if exists "staff can read own club staff" on public.mw_club_staff;
create policy "staff can read own club staff" on public.mw_club_staff for select to authenticated
using (user_id=auth.uid() or exists (select 1 from public.mw_club_staff me where me.club_id=mw_club_staff.club_id and me.user_id=auth.uid() and me.status='active' and me.role in ('club_owner','head_coach')));

drop policy if exists "leaders manage club staff" on public.mw_club_staff;
create policy "leaders manage club staff" on public.mw_club_staff for all to authenticated
using (exists (select 1 from public.mw_club_staff me where me.club_id=mw_club_staff.club_id and me.user_id=auth.uid() and me.status='active' and me.role in ('club_owner','head_coach')))
with check (exists (select 1 from public.mw_club_staff me where me.club_id=mw_club_staff.club_id and me.user_id=auth.uid() and me.status='active' and me.role in ('club_owner','head_coach')));

drop policy if exists "club staff can read audit" on public.mw_club_action_audit;
create policy "club staff can read audit" on public.mw_club_action_audit for select to authenticated
using (exists (select 1 from public.mw_club_staff s where s.club_id=mw_club_action_audit.club_id and s.user_id=auth.uid() and s.status='active'));

create or replace function public.mw_club_record_action(
  p_club_id uuid, p_action_type text, p_status text,
  p_affected_scope jsonb default '{}'::jsonb, p_result jsonb default '{}'::jsonb,
  p_idempotency_key text default null
)
returns public.mw_club_action_audit
language plpgsql security definer set search_path to ''
as $$
declare v_row public.mw_club_action_audit;
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if not exists (select 1 from public.mw_club_staff s where s.club_id=p_club_id and s.user_id=auth.uid() and s.status='active') then
    raise exception 'User is not an active member of this club' using errcode='42501';
  end if;
  if p_status not in ('completed','partial','failed','awaiting_confirmation') then
    raise exception 'Invalid action status' using errcode='22023';
  end if;
  insert into public.mw_club_action_audit(club_id,actor_user_id,action_type,idempotency_key,status,affected_scope,result)
  values (p_club_id,auth.uid(),p_action_type,p_idempotency_key,p_status,coalesce(p_affected_scope,'{}'::jsonb),coalesce(p_result,'{}'::jsonb))
  on conflict (actor_user_id,idempotency_key) do update set result=public.mw_club_action_audit.result
  returning * into v_row;
  return v_row;
end;
$$;

revoke all on function public.mw_club_record_action(uuid,text,text,jsonb,jsonb,text) from public;
grant execute on function public.mw_club_record_action(uuid,text,text,jsonb,jsonb,text) to authenticated;
