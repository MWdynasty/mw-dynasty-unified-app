-- Secure, auditable club staff invitations.
create table if not exists public.mw_club_staff_invitations (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.mw_clubs(id) on delete cascade,
  email text not null,
  email_normalized text generated always as (lower(trim(email))) stored,
  role text not null check (role in ('head_coach','assistant_coach','staff')),
  token_hash text not null unique,
  status text not null default 'pending' check (status in ('pending','sent','accepted','expired','failed')),
  invited_by uuid not null references auth.users(id) on delete restrict,
  invited_at timestamptz not null default now(),
  expires_at timestamptz not null,
  sent_at timestamptz,
  accepted_at timestamptz,
  accepted_by uuid references auth.users(id) on delete set null,
  failure_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists mw_club_staff_invites_club_idx on public.mw_club_staff_invitations(club_id, created_at desc);
create index if not exists mw_club_staff_invites_email_idx on public.mw_club_staff_invitations(email_normalized);
alter table public.mw_club_staff_invitations enable row level security;
grant select, insert, update on public.mw_club_staff_invitations to authenticated;
drop policy if exists "club leaders manage staff invitations" on public.mw_club_staff_invitations;
create policy "club leaders manage staff invitations" on public.mw_club_staff_invitations for all to authenticated
using (exists (select 1 from public.mw_club_staff s where s.club_id=mw_club_staff_invitations.club_id and s.user_id=auth.uid() and s.status='active' and s.role in ('club_owner','head_coach')))
with check (exists (select 1 from public.mw_club_staff s where s.club_id=mw_club_staff_invitations.club_id and s.user_id=auth.uid() and s.status='active' and s.role in ('club_owner','head_coach')));
