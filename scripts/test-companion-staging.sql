-- Run only in the isolated MW Dynasty Season Intelligence Test project.
-- All synthetic rows and claims are transaction-local or rolled back.
begin;
do $qa$
declare uid uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); email text:=uid||'@example.invalid';
begin
 insert into auth.users(id,email) values(uid,email);
 insert into auth.sessions(id,user_id) values(sid,uid);
 insert into public.profiles(user_id,role,account_status) values(uid,'athlete','active') on conflict(user_id) do update set role='athlete',account_status='active';
 insert into public.athletes(user_id,date_of_birth) values(uid,'2002-02-02') on conflict(user_id) do update set date_of_birth=excluded.date_of_birth;
 insert into public.membership_entitlements(source,email,email_normalized,user_id,plan_code,status) values('stripe',email,email,uid,'mw_athlete','active');
 insert into public.athlete_program_state(athlete_id) select id from public.athletes where user_id=uid on conflict(athlete_id) do nothing;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',uid,'session_id',sid,'role','authenticated')::text,true);
end $qa$;
set local role authenticated;
select public.mw_submit_smart_entry_v3(2,'foundation','short',2,2,2,0,1,'clear');
reset role;
-- Model an earlier Smart Entry and a later dashboard switch inside this single rolled-back transaction.
update public.athlete_entry_assessments set created_at=now()-interval '1 day'
 where athlete_id=(select id from public.athletes where user_id=auth.uid());
set local role authenticated;
do $qa$
declare id uuid:=gen_random_uuid(); written uuid; n int;
begin
 if public.mw_training_pathway() is distinct from 'independent' then raise exception 'Expected independent'; end if;
 if not public.mw_companion_can_enroll() then raise exception 'Athlete must be eligible'; end if;
 if public.mw_choose_training_mode('external_coach',null,null) is distinct from 'external_coach' then raise exception 'Evolve choice failed'; end if;
 if public.mw_training_pathway() is distinct from 'external_coach' then raise exception 'Evolve readback failed'; end if;
 written:=public.mw_confirm_external_workout(id,current_date,'manual','Staging fixture','{"category":"other","sets":[],"reps":[]}',true);
 perform public.mw_confirm_external_workout(gen_random_uuid(),greatest(current_date-1,date_trunc('month',current_date)::date),'manual','Timed sprint','{"category":"track","sets":[],"reps":[{"distance_m":200,"time_seconds":25.4,"timing_method":"hand","intent":"competition"}]}',true);
 perform public.mw_confirm_external_workout(gen_random_uuid(),greatest(current_date-2,date_trunc('month',current_date)::date),'manual','Previous sprint','{"category":"track","sets":[],"reps":[{"distance_m":200,"time_seconds":26,"timing_method":"hand","intent":"competition"}]}',true);
 select count(*) into n from public.mw_external_workout_history(current_date);
 if n<>3 or written is distinct from id then raise exception 'Readback failed'; end if;
 if public.mw_choose_training_mode('independent',2,'foundation') is distinct from 'independent' then raise exception 'Velocity choice failed'; end if;
 if not public.mw_has_velocity_choice() then raise exception 'Velocity choice missing'; end if;
 if public.mw_training_pathway() is distinct from 'independent' or (select count(*) from public.mw_external_workout_history(current_date))<>3 then raise exception 'Transition failed'; end if;
end $qa$;
select 'Smart Entry, Evolve, three saved practices, Velocity and retained monthly history passed' as result;
rollback;
