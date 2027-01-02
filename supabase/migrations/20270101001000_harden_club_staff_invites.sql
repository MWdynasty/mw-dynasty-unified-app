-- Harden the club staff invitation contract. This migration is idempotent.
alter table public.mw_club_staff_invitations
  add column if not exists updated_at timestamptz not null default now();

create index if not exists mw_club_staff_invitation_token_hash_idx
  on public.mw_club_staff_invitations(token_hash);

create or replace function public.mw_touch_club_staff_invitation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists mw_club_staff_invitation_updated_at on public.mw_club_staff_invitations;
create trigger mw_club_staff_invitation_updated_at
before update on public.mw_club_staff_invitations
for each row execute function public.mw_touch_club_staff_invitation();

alter table public.mw_club_staff_invitations
  drop constraint if exists mw_club_staff_invitations_token_hash_length;
alter table public.mw_club_staff_invitations
  add constraint mw_club_staff_invitations_token_hash_length
  check (length(token_hash) = 64);
