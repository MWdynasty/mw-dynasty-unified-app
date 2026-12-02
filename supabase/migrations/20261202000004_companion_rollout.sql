create table private.mw_companion_rollout (
  singleton boolean primary key default true check (singleton),
  restricted boolean not null default false
);
insert into private.mw_companion_rollout default values;
create table private.mw_companion_pilot_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table private.mw_companion_rollout enable row level security;
alter table private.mw_companion_pilot_users enable row level security;
revoke all on private.mw_companion_rollout, private.mw_companion_pilot_users from public, anon, authenticated;
create function public.mw_companion_available() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (exists(select from private.mw_companion_rollout where not restricted)
 or exists(select from private.mw_companion_pilot_users where user_id=auth.uid()))
$$;
revoke all on function public.mw_companion_available() from public,anon;
grant execute on function public.mw_companion_available() to authenticated;
create function private.mw_check_companion_rollout() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not public.mw_companion_available() then raise exception 'Pathway unavailable' using errcode='42501'; end if;
 return new;
end $$;
revoke all on function private.mw_check_companion_rollout() from public,anon,authenticated;
create trigger mw_check_companion_rollout before insert on private.mw_companion_enrollments
for each row execute function private.mw_check_companion_rollout();
