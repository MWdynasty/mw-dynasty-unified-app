begin;

create table private.mw_companion_enrollments (
  athlete_id uuid primary key references public.athletes(id) on delete cascade,
  enrolled_at timestamptz not null default now()
);
create table private.mw_external_workouts (
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  client_id uuid not null,
  workout_date date not null,
  capture_method text not null check (capture_method in ('voice','manual')),
  summary text not null check (length(trim(summary)) between 1 and 2000),
  details jsonb not null,
  confirmed_at timestamptz not null default now(),
  primary key (athlete_id,client_id)
);
create index mw_external_calendar on private.mw_external_workouts(athlete_id, workout_date, confirmed_at);
alter table private.mw_companion_enrollments enable row level security;
alter table private.mw_external_workouts enable row level security;
revoke all on private.mw_companion_enrollments,private.mw_external_workouts from public,anon,authenticated;

create function private.mw_companion_owner() returns uuid language sql stable security definer set search_path='' as $$
  select a.id from public.athletes a join public.profiles p on p.user_id=a.user_id
  where a.user_id=auth.uid() and p.role='athlete' and p.account_status='active'
    and public.mw_current_session_active()
$$;

create function public.mw_training_pathway() returns text language sql stable security definer set search_path='' as $$
  select case when exists(select from public.coach_assignments c where c.athlete_id=a.id and c.status='active')
    then 'coach_connected' when exists(select from private.mw_companion_enrollments e where e.athlete_id=a.id)
    then 'external_coach' else 'independent' end
  from public.athletes a where a.id=private.mw_companion_owner()
$$;

create function private.mw_require_companion_access() returns uuid language plpgsql security definer set search_path='' as $$
declare owner_id uuid:=private.mw_companion_owner(); access jsonb;
begin
  perform 1 from public.athletes where id=owner_id for update;
  access:=public.mw_my_feature_access();
  if owner_id is null or not coalesce(access @> '{"has_access":true,"smart_entry":true,"access_mode":"individual_full","mw_training_system":true}',false)
    or exists(select from public.coach_assignments c where c.athlete_id=owner_id and c.status='active') then
    raise exception 'Eligible independent athlete account required' using errcode='42501';
  end if;
  return owner_id;
end $$;

create function public.mw_enter_companion() returns text language plpgsql security definer set search_path='' as $$
begin
  insert into private.mw_companion_enrollments(athlete_id) values(private.mw_require_companion_access()) on conflict do nothing;
  return 'external_coach';
end $$;

create function public.mw_confirm_external_workout(p_id uuid,p_date date,p_source text,p_summary text,p_details jsonb,p_confirmed boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare owner_id uuid:=private.mw_require_companion_access(); existing private.mw_external_workouts; entry jsonb;
begin
  if not exists(select from private.mw_companion_enrollments where athlete_id=owner_id) then
    raise exception 'Performance Companion required' using errcode='42501';
  end if;
  if p_confirmed is distinct from true or p_details is null or jsonb_typeof(p_details)<>'object'
    or length(p_details::text)>65536 or (p_details-'category'-'reps'-'sets'-'effort')<>'{}'::jsonb
    or not (p_details ?& array['category','reps','sets'])
    or coalesce(p_details->>'category','') not in ('track','strength','combined','recovery','other')
    or jsonb_typeof(p_details->'reps')<>'array' or jsonb_typeof(p_details->'sets')<>'array'
    or jsonb_array_length(p_details->'reps')>200 or jsonb_array_length(p_details->'sets')>200
    or (p_details->>'effort' is not null and not coalesce((p_details->'effort') in ('1','2','3','4','5','6','7','8','9','10'),false))
    or (p_details->>'category' in ('track','strength','combined') and p_details->'reps'='[]' and p_details->'sets'='[]') then
    raise exception 'Invalid confirmed workout' using errcode='22023';
  end if;
  for entry in select value from jsonb_array_elements(p_details->'reps') loop
    if not coalesce(jsonb_typeof(entry->'distance_m')='number' and (entry->>'distance_m')::numeric between 1 and 100000
      and entry->>'timing_method' in ('unknown','hand','electronic')
      and entry->>'intent' in ('unknown','acceleration','maximum_velocity','speed_endurance','tempo','technical','competition','recovery')
      and (entry->>'time_seconds' is null or (jsonb_typeof(entry->'time_seconds')='number' and (entry->>'time_seconds')::numeric between 0.01 and 86400))
      and (entry->>'recovery_seconds' is null or (jsonb_typeof(entry->'recovery_seconds')='number' and (entry->>'recovery_seconds')::numeric between 0 and 86400))
      and (entry-array['distance_m','time_seconds','recovery_seconds','timing_method','intent'])='{}',false) then
      raise exception 'Invalid track entry' using errcode='22023';
    end if;
  end loop;
  for entry in select value from jsonb_array_elements(p_details->'sets') loop
    if not coalesce(jsonb_typeof(entry->'exercise')='string' and length(trim(entry->>'exercise')) between 1 and 100
      and entry->>'unit' in ('lb','kg') and jsonb_typeof(entry->'weight')='number' and (entry->>'weight')::numeric between 0 and 2000
      and jsonb_typeof(entry->'reps')='number' and (entry->>'reps')::numeric between 1 and 100
      and (entry->>'reps')::numeric=trunc((entry->>'reps')::numeric)
      and (entry-array['exercise','weight','unit','reps'])='{}',false) then
      raise exception 'Invalid strength entry' using errcode='22023';
    end if;
  end loop;
  insert into private.mw_external_workouts(athlete_id,client_id,workout_date,capture_method,summary,details)
    values(owner_id,p_id,p_date,p_source,trim(p_summary),p_details) on conflict do nothing;
  select * into strict existing from private.mw_external_workouts where athlete_id=owner_id and client_id=p_id;
  if (existing.workout_date,existing.capture_method,existing.summary,existing.details)
    is distinct from (p_date,p_source,trim(p_summary),p_details) then
    raise exception 'Workout identity already used' using errcode='23505';
  end if;
  return p_id;
end $$;

create function public.mw_external_workout_history(p_month date)
returns table(id uuid,date date,source text,summary text,details jsonb,training_authority text,evidence_status text)
language sql stable security definer set search_path='' as $$
  select client_id,workout_date,capture_method,summary,details,'external_coach'::text,'self_reported'::text
  from private.mw_external_workouts where athlete_id=private.mw_companion_owner()
    and workout_date>=date_trunc('month',p_month) and workout_date<date_trunc('month',p_month)+interval '1 month'
  order by workout_date desc, confirmed_at desc, client_id
$$;
revoke all on function private.mw_companion_owner(), private.mw_require_companion_access() from public,anon,authenticated;
revoke all on function public.mw_training_pathway(),public.mw_enter_companion(),public.mw_confirm_external_workout(uuid,date,text,text,jsonb,boolean),public.mw_external_workout_history(date) from public,anon;
grant execute on function public.mw_training_pathway(),public.mw_enter_companion(),public.mw_confirm_external_workout(uuid,date,text,text,jsonb,boolean),public.mw_external_workout_history(date) to authenticated;
commit;
