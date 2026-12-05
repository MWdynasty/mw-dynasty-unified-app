create or replace function private.mw_route_department_task()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.agent_code is null and new.department is not null and new.status='queued' then
    select a.code into new.agent_code from public.founder_ai_agents a
      where a.department=new.department and a.status='active'
        and a.org_level='executive' and a.manager_code is null
      order by a.sort_order,a.code limit 1;
  end if;
  return new;
end $$;
revoke all on function private.mw_route_department_task() from public,anon,authenticated,service_role;
create trigger mw_route_department_task before insert or update of department,agent_code,status
on public.founder_ai_tasks for each row execute function private.mw_route_department_task();
update public.founder_ai_tasks set department=department where agent_code is null and department is not null and status='queued';