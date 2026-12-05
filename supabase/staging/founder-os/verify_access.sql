begin;
do $$ declare u uuid:=gen_random_uuid(); s uuid:=gen_random_uuid(); begin
 insert into auth.users(id) values(u);
 insert into auth.sessions(id,user_id) values(s,u);
 insert into public.profiles(user_id,role,account_status) values(u,'founder_owner','active');
 perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',u,'session_id',s)::text,true);
end $$;
set local role authenticated;
do $$ begin
 if (select count(*) from public.founder_ai_agents)<>61 then raise exception 'Founder roster unreadable'; end if;
 perform public.mw_founder_ai_playbooks_snapshot();
 perform public.mw_founder_ai_objectives_snapshot();
 perform public.mw_founder_ai_headquarters_context_snapshot();
 perform public.mw_founder_ai_operating_queue_snapshot();
 perform public.mw_founder_autonomy_snapshot();
end $$;
reset role;
update public.profiles set role='coach' where user_id=auth.uid();
set local role authenticated;
do $$ begin
 if exists(select from public.founder_ai_agents) then raise exception 'Coach accessed founder roster'; end if;
end $$;
reset role;
update public.profiles set role='athlete' where user_id=auth.uid();
set local role authenticated;
do $$ begin
 if exists(select from public.founder_ai_agents) then raise exception 'Athlete accessed founder roster'; end if;
end $$;
reset role;
update public.profiles set role='founder_owner' where user_id=auth.uid();
delete from auth.sessions where id=(auth.jwt()->>'session_id')::uuid;
set local role authenticated;
do $$ begin
 if exists(select from public.founder_ai_agents) then raise exception 'Revoked founder session read the roster'; end if;
end $$;
rollback;