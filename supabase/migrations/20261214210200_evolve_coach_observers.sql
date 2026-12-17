begin;
-- The preview must be explicitly enabled on an isolated staging database.
create table private.mw_evolve_observer_rollout (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false
);
insert into private.mw_evolve_observer_rollout default values;
create table private.mw_evolve_observers (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  coach_email text not null,
  token_hash bytea not null unique,
  invite_expires_at timestamptz not null,
  accepted_by uuid references auth.users(id) on delete cascade,
  unique (athlete_id, coach_email)
);
alter table private.mw_evolve_observer_rollout enable row level security;
alter table private.mw_evolve_observers enable row level security;
revoke all on private.mw_evolve_observer_rollout, private.mw_evolve_observers from public, anon, authenticated;
create index on private.mw_evolve_observers (accepted_by);

create function private.mw_evolve_observers_enabled() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from private.mw_evolve_observer_rollout where enabled)
$$;
create function private.mw_evolve_sharing_allowed(p_athlete uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select private.mw_evolve_observers_enabled() and exists (
    select 1
    from public.athletes a
    join public.profiles p on p.user_id=a.user_id
    join private.mw_companion_enrollments ce on ce.athlete_id=a.id
    where a.id=p_athlete and a.date_of_birth <= current_date - interval '19 years'
      and p.role='athlete' and p.account_status='active'
      and not exists(select 1 from public.coach_assignments ca where ca.athlete_id=a.id and ca.status='active')
      and exists(select 1 from public.membership_entitlements me
        where me.user_id=a.user_id and me.plan_code='mw_athlete'
          and me.status in ('active','trialing','cancelled')
          and me.access_starts_at <= now() and (me.access_ends_at is null or me.access_ends_at > now())
          and me.source not in ('coach_sponsored','coach_pilot')
          and coalesce(me.metadata->>'billing_type','individual') not in ('coach_sponsored','coach_pilot'))
  )
$$;
create function private.mw_evolve_observer_invite(p_email text,p_consent boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare a uuid:=private.mw_require_companion_access(); e text:=lower(trim(p_email)); t uuid:=gen_random_uuid();
begin
  if p_consent is distinct from true or private.mw_evolve_sharing_allowed(a) is not true then
    raise exception 'Adult MW Evolve sharing consent required' using errcode='42501';
  end if;
  if e is null or length(e)>254 or e !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    or exists(select 1 from auth.users u where u.id=auth.uid() and lower(trim(u.email))=e) then
    raise exception 'Enter a valid coach email other than your own' using errcode='22023';
  end if;
  insert into private.mw_evolve_observers(athlete_id,coach_email,token_hash,invite_expires_at)
  values(a,e,sha256(convert_to(t::text,'UTF8')),now()+interval '7 days')
  on conflict(athlete_id,coach_email) do update
    set token_hash=excluded.token_hash,invite_expires_at=excluded.invite_expires_at
    where mw_evolve_observers.accepted_by is null;
  if not found then raise exception 'This coach already has access' using errcode='23505'; end if;
  return t;
end $$;
create function private.mw_evolve_observer_accept(p_token uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare u uuid:=private.mw_authenticated_uid();
begin
  update private.mw_evolve_observers o set accepted_by=u
  from auth.users cu,public.athletes a
  where cu.id=u and cu.email_confirmed_at is not null and a.id=o.athlete_id and a.user_id<>u
    and lower(trim(cu.email))=o.coach_email
    and o.token_hash=sha256(convert_to(p_token::text,'UTF8'))
    and (o.accepted_by=u or (o.accepted_by is null and o.invite_expires_at>now()))
    and private.mw_evolve_sharing_allowed(o.athlete_id);
  if not found then raise exception 'Invite unavailable to this verified account' using errcode='42501'; end if;
  return true;
end $$;
create function private.mw_evolve_observer_connections()
returns table(id uuid,email text,status text)
language plpgsql stable security definer set search_path='' as $$
begin
  if private.mw_evolve_observers_enabled() is not true then
    raise exception 'Coach sharing preview unavailable' using errcode='42501';
  end if;
  return query
  select o.id,o.coach_email,case when o.accepted_by is not null then 'accepted'
    when o.invite_expires_at>now() then 'pending' else 'expired' end
  from private.mw_evolve_observers o
  where o.athlete_id=private.mw_companion_owner()
  order by o.coach_email;
end
$$;
create function private.mw_evolve_observer_revoke(p_id uuid) returns void
language sql security definer set search_path='' as $$
  delete from private.mw_evolve_observers where id=p_id and athlete_id=private.mw_companion_owner()
$$;
create function private.mw_evolve_observer_summary()
returns table(connection_id uuid, athlete_name text, recent_workouts jsonb)
language sql stable security definer set search_path='' as $$
  select o.id,coalesce(nullif(trim(p.first_name),''),'Athlete'),coalesce(w.rows,'[]'::jsonb)
  from private.mw_evolve_observers o
  join public.athletes a on a.id=o.athlete_id
  join public.profiles p on p.user_id=a.user_id
  join auth.users u on u.id=o.accepted_by and u.email_confirmed_at is not null and lower(trim(u.email))=o.coach_email
  left join lateral (
    select jsonb_agg(jsonb_build_object('date',x.workout_date,'category',x.details->>'category')
      order by x.workout_date desc,x.confirmed_at desc) as rows
    from (select workout_date,details,confirmed_at from private.mw_external_workouts w
      where w.athlete_id=o.athlete_id
      order by w.workout_date desc,w.confirmed_at desc limit 20) x
  ) w on true
  where o.accepted_by=private.mw_authenticated_uid() and private.mw_evolve_sharing_allowed(o.athlete_id)
  order by o.id
$$;
revoke all on function private.mw_evolve_observers_enabled(),private.mw_evolve_sharing_allowed(uuid) from public,anon,authenticated;

create function public.mw_evolve_observer_invite(p_email text,p_consent boolean) returns uuid
language sql security invoker set search_path='' as $$select private.mw_evolve_observer_invite(p_email,p_consent)$$;
create function public.mw_evolve_observer_accept(p_token uuid) returns boolean
language sql security invoker set search_path='' as $$select private.mw_evolve_observer_accept(p_token)$$;
create function public.mw_evolve_observer_connections() returns table(id uuid,email text,status text)
language sql stable security invoker set search_path='' as $$select * from private.mw_evolve_observer_connections()$$;
create function public.mw_evolve_observer_revoke(p_id uuid) returns void
language sql security invoker set search_path='' as $$select private.mw_evolve_observer_revoke(p_id)$$;
create function public.mw_evolve_observer_summary() returns table(connection_id uuid,athlete_name text,recent_workouts jsonb)
language sql stable security invoker set search_path='' as $$select * from private.mw_evolve_observer_summary()$$;
revoke all on function private.mw_evolve_observer_invite(text,boolean),private.mw_evolve_observer_accept(uuid),private.mw_evolve_observer_connections(),private.mw_evolve_observer_revoke(uuid),private.mw_evolve_observer_summary() from public,anon,authenticated;
grant execute on function private.mw_evolve_observer_invite(text,boolean),private.mw_evolve_observer_accept(uuid),private.mw_evolve_observer_connections(),private.mw_evolve_observer_revoke(uuid),private.mw_evolve_observer_summary() to authenticated;
revoke all on function public.mw_evolve_observer_invite(text,boolean),public.mw_evolve_observer_accept(uuid),public.mw_evolve_observer_connections(),public.mw_evolve_observer_revoke(uuid),public.mw_evolve_observer_summary() from public,anon,authenticated;
grant execute on function public.mw_evolve_observer_invite(text,boolean),public.mw_evolve_observer_accept(uuid),public.mw_evolve_observer_connections(),public.mw_evolve_observer_revoke(uuid),public.mw_evolve_observer_summary() to authenticated;
commit;
