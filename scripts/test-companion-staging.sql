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
do $qa$
declare id uuid:=gen_random_uuid(); written uuid; n int;
begin
 if public.mw_training_pathway() is distinct from 'independent' then raise exception 'Expected independent'; end if;
 perform public.mw_enter_companion();
 written:=public.mw_confirm_external_workout(id,current_date,'manual','Staging fixture','{"category":"other","sets":[],"reps":[]}',true);
 select count(*) into n from public.mw_external_workout_history(current_date);
 if n<>1 or written is distinct from id then raise exception 'Readback failed'; end if;
 perform public.mw_return_to_velocity(true,2,'foundation','short',2,2,2,0,1,'clear');
 if public.mw_training_pathway() is distinct from 'independent' or (select count(*) from public.mw_external_workout_history(current_date))<>1 then raise exception 'Transition failed'; end if;
end $qa$;
select 'Staging entitlement, enrollment, confirmation and monthly readback, return and history retention passed' as result;
rollback;
