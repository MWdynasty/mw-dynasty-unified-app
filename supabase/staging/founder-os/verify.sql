-- MW Dynasty Phase 1 Staging only. Synthetic fixtures are rolled back.
begin;
do $$ begin
 if (select count(*) from pg_class where relnamespace='public'::regnamespace and relkind='r' and left(relname,8)='founder_' and relrowsecurity) <> 33 then raise exception 'Unexpected RLS table count'; end if;
 if exists(select from pg_class where relnamespace='public'::regnamespace and relkind='r' and left(relname,8)='founder_' and has_table_privilege('anon',oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')) then raise exception 'Anonymous table access'; end if;
 if exists(select from pg_proc where pronamespace='public'::regnamespace and proname ~ '^mw_(autonomy_|execution_)' and (has_function_privilege('authenticated',oid,'EXECUTE') or has_function_privilege('anon',oid,'EXECUTE'))) then raise exception 'Worker RPC exposed'; end if;
 if exists(select from public.founder_ai_agents a where a.manager_code is not null and not exists(select from public.founder_ai_agents m where m.code=a.manager_code and m.status='active')) then raise exception 'Missing manager'; end if;
end $$;
set local role authenticated;
do $$ begin
 if exists(select from public.founder_ai_agents) then raise exception 'Non-founder sees roster'; end if;
 begin perform public.mw_autonomy_begin_cycle_v2(1); raise exception 'Worker RPC allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.founder_ai_tasks set status='cancelled' where status='queued';
update public.founder_ai_autonomy_config set enabled=true where singleton;
insert into public.founder_ai_tasks(title,department,priority) select 'Draft synthetic department brief',department,'normal' from public.founder_ai_agents group by department;
do $$ begin
 if (select count(distinct t.department) from public.founder_ai_tasks t join public.founder_ai_agents a on a.code=t.agent_code and a.department=t.department where t.title='Draft synthetic department brief' and a.manager_code is null)<>12 then raise exception 'Department routing failed'; end if;
end $$;
set local role service_role;
set local "request.jwt.claims"='{"role":"service_role"}';
do $$ declare c jsonb; t uuid; cycle uuid; result jsonb; begin
 c:=public.mw_autonomy_begin_cycle_v2(1); t:=(c#>>'{tasks,0,task,id}')::uuid; cycle:=(c->>'cycle_id')::uuid;
 if t is null or cycle is null then raise exception 'Missing claimed task'; end if;
 result:=public.mw_autonomy_record_task_result(t,gen_random_uuid(),'synthetic','test',null,'completed_internal');
 if (result->>'updated')::boolean then raise exception 'Accepted stale completion'; end if;
 if public.mw_autonomy_fail_task(t,gen_random_uuid(),'synthetic') then raise exception 'Accepted stale failure'; end if;
 result:=public.mw_autonomy_record_task_result(t,cycle,'synthetic fixture','test',null,'completed_internal');
 if result->>'status' is distinct from 'completed' then raise exception 'Valid completion failed'; end if;
 if (public.mw_autonomy_record_task_result(t,cycle,'retry','test',null,'completed_internal')->>'updated')::boolean then raise exception 'Accepted duplicate result'; end if;
end $$;
reset role;
do $$ begin
 if not exists(select from public.founder_ai_autonomy_cycles where status='completed' and claimed_count=1 and completed_count=1) then raise exception 'Missing completed cycle'; end if;
end $$;
rollback;
