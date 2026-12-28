-- Practice Mode durability repair. Canonical rep rows own all derived counts.
alter table public.workout_completions add column if not exists rep_total smallint, add column if not exists reps_on_target smallint;
create or replace function public.mw_reconcile_practice_rep_counts(p_athlete_id uuid,p_workout_key text) returns jsonb language plpgsql security definer set search_path to '' as $f$
declare v_total integer; v_hit integer; v_status text;
begin
 select count(*)::integer,count(*) filter(where pace_status='on_pace')::integer into v_total,v_hit from public.athlete_practice_rep_results where athlete_id=p_athlete_id and workout_key=p_workout_key;
 if coalesce(v_total,0)=0 then return jsonb_build_object('ok',true,'rep_total',0,'reps_on_target',0,'updated',false); end if;
 v_status:=case when v_hit=v_total then 'all' when v_hit>0 then 'some' else 'none' end;
 update public.workout_completions set rep_total=v_total,reps_on_target=v_hit,pace_reps_total=v_total,pace_reps_hit=v_hit,pace_check_status=v_status,performance_checked_at=coalesce(performance_checked_at,now()) where athlete_id=p_athlete_id and workout_key=p_workout_key;
 return jsonb_build_object('ok',true,'rep_total',v_total,'reps_on_target',v_hit,'updated',true);
end $f$;
create or replace function public.mw_reconcile_practice_rep_counts_trigger() returns trigger language plpgsql security definer set search_path to '' as $f$
begin
 if tg_op<>'DELETE' then perform public.mw_reconcile_practice_rep_counts(new.athlete_id,new.workout_key); end if;
 if tg_op='DELETE' or (tg_op='UPDATE' and (old.athlete_id is distinct from new.athlete_id or old.workout_key is distinct from new.workout_key)) then perform public.mw_reconcile_practice_rep_counts(old.athlete_id,old.workout_key); end if;
 return coalesce(new,old);
end $f$;
drop trigger if exists athlete_practice_rep_results_reconcile_counts on public.athlete_practice_rep_results;
create trigger athlete_practice_rep_results_reconcile_counts after insert or update or delete on public.athlete_practice_rep_results for each row execute function public.mw_reconcile_practice_rep_counts_trigger();
create or replace function public.mw_repair_practice_rep_counts() returns jsonb language plpgsql security definer set search_path to '' as $f$
declare v_athlete_id uuid; v_repaired integer:=0; v_row record;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select id into v_athlete_id from public.athletes where user_id=auth.uid() limit 1;
 if v_athlete_id is null then raise exception 'Athlete profile not found' using errcode='42501'; end if;
 for v_row in select distinct workout_key from public.athlete_practice_rep_results where athlete_id=v_athlete_id and workout_key is not null loop perform public.mw_reconcile_practice_rep_counts(v_athlete_id,v_row.workout_key); v_repaired:=v_repaired+1; end loop;
 return jsonb_build_object('ok',true,'repaired',v_repaired);
end $f$;
revoke all on function public.mw_reconcile_practice_rep_counts(uuid,text) from public,anon,authenticated;
revoke all on function public.mw_repair_practice_rep_counts() from public,anon; grant execute on function public.mw_repair_practice_rep_counts() to authenticated;

create or replace function public.mw_repair_practice_rep_counts_for_athlete(p_athlete_id uuid) returns jsonb language plpgsql security definer set search_path to '' as $f$
declare v_role text; v_repaired integer:=0; v_row record;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 v_role:=private.mw_current_role()::text;
 if v_role not in ('coach','admin','founder_owner') then raise exception 'Coach access required' using errcode='42501'; end if;
 if v_role='coach' and not private.mw_coach_is_assigned(p_athlete_id) then raise exception 'This athlete is not assigned to your coach account' using errcode='42501'; end if;
 for v_row in select distinct workout_key from public.athlete_practice_rep_results where athlete_id=p_athlete_id and workout_key is not null loop perform public.mw_reconcile_practice_rep_counts(p_athlete_id,v_row.workout_key); v_repaired:=v_repaired+1; end loop;
 return jsonb_build_object('ok',true,'repaired',v_repaired);
end $f$;
revoke all on function public.mw_repair_practice_rep_counts_for_athlete(uuid) from public,anon; grant execute on function public.mw_repair_practice_rep_counts_for_athlete(uuid) to authenticated;
