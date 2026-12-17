-- Route warning/failing performance measurements into the Reliability AI queue.
create unique index if not exists founder_ai_tasks_slo_source_key_idx
  on public.founder_ai_tasks(source_key)
  where source_key is not null;

create or replace function public.mw_queue_slo_ai_action()
returns trigger
language plpgsql
security definer
set search_path=public
as $$
begin
  if new.status in ('warning','failing')
     and (old.status is distinct from new.status or old.last_measured_at is distinct from new.last_measured_at) then
    insert into public.founder_ai_tasks
      (agent_code,title,description,department,priority,status,source,requires_approval,approval_status,metadata,source_key)
    values
      ('reliability',
       case when new.status='failing' then 'Investigate failing performance SLO: '||new.display_name else 'Review warning performance SLO: '||new.display_name end,
       'Analyze the latest SLO measurement, identify likely causes, collect evidence, and prepare a remediation plan. Do not change production behavior without Founder approval.',
       'Technology',case when new.status='failing' then 'critical' else 'high' end,'queued','performance_slo',true,'pending',
       jsonb_build_object('metric_key',new.metric_key,'status',new.status,'value',new.last_value,'target',new.target_value,'warning',new.warning_value,'unit',new.unit,'measured_at',new.last_measured_at),
       'performance-slo:'||new.metric_key||':'||to_char(new.last_measured_at at time zone 'UTC','YYYYMMDDHH24MI'))
    on conflict (source_key) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists performance_slo_ai_action on public.performance_slo_registry;
create trigger performance_slo_ai_action
after update of status,last_value,last_measured_at on public.performance_slo_registry
for each row execute function public.mw_queue_slo_ai_action();
