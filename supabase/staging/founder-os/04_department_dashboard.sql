CREATE OR REPLACE FUNCTION private.mw_sync_ai_operating_queue()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_created integer := 0;
  v_count integer := 0;
begin
  if private.mw_authenticated_uid() is null or not private.mw_is_founder() then
    raise exception 'Founder / Owner access required' using errcode='42501';
  end if;

  update public.founder_ai_tasks t
  set status='completed',
      completed_at=coalesce(t.completed_at,now()),
      output_summary=coalesce(t.output_summary,'System signal resolved: the associated launch gate is now verified.'),
      updated_at=now()
  from public.founder_launch_gates g
  where t.source_key='launch_gate:'||g.gate_code
    and g.status='verified'
    and t.status in ('queued','in_progress','blocked');

  update public.founder_ai_tasks t
  set status='completed',
      completed_at=coalesce(t.completed_at,now()),
      output_summary=coalesce(t.output_summary,'System signal resolved: the associated risk is resolved or closed.'),
      updated_at=now()
  from public.founder_risk_register r
  where t.source_key='risk:'||r.id::text
    and r.status in ('resolved','closed')
    and t.status in ('queued','in_progress','blocked');

  update public.founder_ai_tasks t
  set status='cancelled',
      output_summary=coalesce(t.output_summary,'Source notification was dismissed by the Founder.'),
      updated_at=now()
  from public.founder_notifications n
  where t.source_key='notification:'||n.id::text
    and n.status='dismissed'
    and t.status in ('queued','in_progress','blocked');

  insert into public.founder_ai_tasks(
    agent_code,title,description,department,priority,status,source,source_key,
    requires_approval,approval_status,metadata
  )
  select
    case n.notification_type
      when 'coach_application' then 'operations_director'
      when 'billing' then 'controller'
      when 'support' then 'support_manager'
      when 'public_support' then 'support_manager'
      when 'account_deletion' then 'legal_risk'
      when 'diagnostic' then 'release_qa'
      else 'chief_of_staff'
    end,
    case n.notification_type
      when 'coach_application' then 'Analyze Coach application review item'
      when 'billing' then 'Analyze billing exception'
      when 'support' then 'Triage member support signal'
      when 'public_support' then 'Triage website support signal'
      when 'account_deletion' then 'Prepare account-deletion compliance review'
      when 'diagnostic' then 'Analyze launch diagnostic error'
      else 'Analyze Founder notification'
    end,
    concat(n.title,case when coalesce(n.detail,'')<>'' then E'\n' || n.detail else '' end),
    case n.notification_type
      when 'coach_application' then 'Operations'
      when 'billing' then 'Finance'
      when 'support' then 'Customer Success'
      when 'public_support' then 'Customer Success'
      when 'account_deletion' then 'Legal / Compliance'
      when 'diagnostic' then 'Technology'
      else 'Executive Office'
    end,
    case when n.severity='urgent' then 'urgent' when n.severity='high' then 'high' else 'normal' end,
    'queued','system_signal','notification:'||n.id::text,
    false,null,
    jsonb_build_object('signal_type','founder_notification','notification_id',n.id,'action_view',n.action_view)
  from public.founder_notifications n
  where n.status='unread'
    and n.severity in ('urgent','high')
    and not exists(
      select 1 from public.founder_ai_tasks t where t.source_key='notification:'||n.id::text
    )
  on conflict (source_key) where source_key is not null do nothing;
  get diagnostics v_count = row_count;
  v_created := v_created + v_count;

  insert into public.founder_ai_tasks(
    agent_code,title,description,department,priority,status,source,source_key,
    requires_approval,approval_status,metadata
  )
  select
    coalesce(r.owner_agent_code,'legal_risk'),
    'Analyze risk: '||r.title,
    concat(coalesce(r.description,''),case when coalesce(r.mitigation,'')<>'' then E'\nCurrent mitigation: '||r.mitigation else '' end),
    case
      when r.category ilike '%security%' or r.category ilike '%deployment%' then 'Technology'
      when r.category ilike '%app store%' or r.category ilike '%legal%' or r.category ilike '%privacy%' then 'Legal / Compliance'
      when r.category ilike '%website%' then 'Product'
      else 'Executive Office'
    end,
    case when r.severity='critical' then 'urgent' else 'high' end,
    'queued','system_signal','risk:'||r.id::text,
    false,null,
    jsonb_build_object('signal_type','risk','risk_id',r.id,'severity',r.severity)
  from public.founder_risk_register r
  where r.status in ('open','mitigating')
    and r.severity in ('high','critical')
    and not exists(
      select 1 from public.founder_ai_tasks t where t.source_key='risk:'||r.id::text
    )
  on conflict (source_key) where source_key is not null do nothing;
  get diagnostics v_count = row_count;
  v_created := v_created + v_count;

  insert into public.founder_ai_tasks(
    agent_code,title,description,department,priority,status,source,source_key,
    requires_approval,approval_status,metadata
  )
  select
    coalesce(g.owner_agent_code,'release_qa'),
    'Prepare launch gate: '||g.title,
    concat(coalesce(g.description,''),case when coalesce(g.evidence,'')<>'' then E'\nCurrent evidence: '||g.evidence else '' end),
    case
      when g.category ilike '%app store%' or g.category ilike '%compliance%' then 'Legal / Compliance'
      when g.category ilike '%billing%' then 'Finance'
      when g.category ilike '%website%' then 'Product'
      else 'Technology'
    end,
    case when g.status='blocked' then 'urgent' else 'high' end,
    'queued','system_signal','launch_gate:'||g.gate_code,
    false,null,
    jsonb_build_object('signal_type','launch_gate','gate_code',g.gate_code,'gate_status',g.status)
  from public.founder_launch_gates g
  where g.required
    and g.status in ('pending','blocked')
    and g.gate_code<>'founder_go_live'
    and not exists(
      select 1 from public.founder_ai_tasks t where t.source_key='launch_gate:'||g.gate_code
    )
  on conflict (source_key) where source_key is not null do nothing;
  get diagnostics v_count = row_count;
  v_created := v_created + v_count;

  return v_created;
end $function$
;
revoke all on function private.mw_sync_ai_operating_queue() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.mw_founder_ai_operating_queue_snapshot()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_created integer;
begin
  if private.mw_authenticated_uid() is null or not private.mw_is_founder() then
    raise exception 'Founder / Owner access required' using errcode='42501';
  end if;

  v_created := private.mw_sync_ai_operating_queue();

  return jsonb_build_object(
    'generated_at',now(),
    'created_now',v_created,
    'open_system_tasks',(select count(*) from public.founder_ai_tasks where source='system_signal' and status in ('queued','in_progress','waiting_approval','blocked')),
    'urgent_system_tasks',(select count(*) from public.founder_ai_tasks where source='system_signal' and status in ('queued','in_progress','waiting_approval','blocked') and priority='urgent'),
    'items',coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',t.id,'agent_code',t.agent_code,'title',t.title,'department',t.department,'priority',t.priority,
        'status',t.status,'source_key',t.source_key,'metadata',t.metadata,'created_at',t.created_at
      ) order by case t.priority when 'urgent' then 1 when 'high' then 2 else 3 end,t.created_at desc)
      from (
        select * from public.founder_ai_tasks
        where source='system_signal' and status in ('queued','in_progress','waiting_approval','blocked')
        order by created_at desc limit 100
      ) t
    ),'[]'::jsonb)
  );
end $function$
;
revoke all on function public.mw_founder_ai_operating_queue_snapshot() from public,anon,authenticated,service_role;
grant execute on function public.mw_founder_ai_operating_queue_snapshot() to authenticated;
CREATE OR REPLACE FUNCTION public.mw_founder_ai_objectives_snapshot()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if private.mw_authenticated_uid() is null or not private.mw_is_founder() then
    raise exception 'Founder / Owner access required' using errcode='42501';
  end if;

  return jsonb_build_object(
    'generated_at',now(),
    'objectives',coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',o.id,
        'title',o.title,
        'description',o.description,
        'priority',o.priority,
        'status',o.status,
        'owner_agent_code',o.owner_agent_code,
        'target_date',o.target_date,
        'success_definition',o.success_definition,
        'source',o.source,
        'created_at',o.created_at,
        'updated_at',o.updated_at,
        'completed_at',o.completed_at,
        'task_total',coalesce(t.task_total,0),
        'task_completed',coalesce(t.task_completed,0),
        'task_waiting_approval',coalesce(t.task_waiting_approval,0),
        'task_blocked',coalesce(t.task_blocked,0),
        'task_open',coalesce(t.task_open,0),
        'progress_percent',case when coalesce(t.task_total,0)>0
          then round((coalesce(t.task_completed,0)::numeric/t.task_total::numeric)*100)::integer
          else 0 end,
        'approval_pending',coalesce(a.approval_pending,0),
        'tasks',coalesce(t.tasks,'[]'::jsonb)
      ) order by
        case o.status when 'active' then 1 when 'draft' then 2 when 'paused' then 3 when 'completed' then 4 else 5 end,
        case o.priority when 'urgent' then 1 when 'high' then 2 when 'normal' then 3 else 4 end,
        o.updated_at desc)
      from public.founder_ai_objectives o
      left join lateral (
        select
          count(*) task_total,
          count(*) filter(where x.status='completed') task_completed,
          count(*) filter(where x.status='waiting_approval') task_waiting_approval,
          count(*) filter(where x.status='blocked') task_blocked,
          count(*) filter(where x.status in ('queued','in_progress','waiting_approval','blocked')) task_open,
          jsonb_agg(jsonb_build_object(
            'id',x.id,'agent_code',x.agent_code,'title',x.title,'description',x.description,
            'department',x.department,'priority',x.priority,'status',x.status,
            'requires_approval',x.requires_approval,'approval_status',x.approval_status,
            'sequence_no',x.sequence_no,'depends_on',x.depends_on,'output_summary',x.output_summary,
            'created_at',x.created_at,'completed_at',x.completed_at
          ) order by coalesce(x.sequence_no,9999),x.created_at) tasks
        from public.founder_ai_tasks x
        where x.objective_id=o.id and x.status<>'cancelled'
      ) t on true
      left join lateral (
        select count(*) approval_pending
        from public.founder_approvals a
        where a.objective_id=o.id and a.status='pending'
      ) a on true
    ),'[]'::jsonb),
    'summary',jsonb_build_object(
      'active',(select count(*) from public.founder_ai_objectives where status='active'),
      'waiting_approval',(select count(distinct objective_id) from public.founder_ai_tasks where objective_id is not null and status='waiting_approval'),
      'completed_30d',(select count(*) from public.founder_ai_objectives where status='completed' and completed_at>now()-interval '30 days')
    )
  );
end $function$
;
revoke all on function public.mw_founder_ai_objectives_snapshot() from public,anon,authenticated,service_role;
grant execute on function public.mw_founder_ai_objectives_snapshot() to authenticated;
CREATE OR REPLACE FUNCTION public.mw_founder_ai_headquarters_context_snapshot()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'projects', coalesce((select jsonb_agg(to_jsonb(x)) from (select * from public.founder_ai_collaboration_projects order by updated_at desc limit 30) x), '[]'::jsonb),
    'members', coalesce((select jsonb_agg(to_jsonb(x)) from (select * from public.founder_ai_project_members limit 150) x), '[]'::jsonb),
    'work_events', coalesce((select jsonb_agg(to_jsonb(x)) from (select * from public.founder_ai_work_events order by created_at desc limit 120) x), '[]'::jsonb),
    'presentations', coalesce((select jsonb_agg(to_jsonb(x)) from (select * from public.founder_ai_presentations order by created_at desc limit 50) x), '[]'::jsonb),
    'authorizations', coalesce((select jsonb_agg(to_jsonb(x)) from (select * from public.founder_ai_authorizations order by created_at desc limit 50) x), '[]'::jsonb),
    'authority_rules', coalesce((select jsonb_agg(to_jsonb(x)) from (select * from public.founder_ai_authority_rules limit 50) x), '[]'::jsonb)
  );
$function$
;
revoke all on function public.mw_founder_ai_headquarters_context_snapshot() from public,anon,authenticated,service_role;
grant execute on function public.mw_founder_ai_headquarters_context_snapshot() to authenticated;
CREATE OR REPLACE FUNCTION public.mw_founder_ai_playbooks_snapshot()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if private.mw_authenticated_uid() is null or not private.mw_is_founder() then
    raise exception 'Founder / Owner access required' using errcode='42501';
  end if;
  return jsonb_build_object(
    'generated_at',now(),
    'agents',coalesce((
      select jsonb_agg(jsonb_build_object(
        'code',a.code,'name',a.name,'title',a.title,'department',a.department,'manager_code',a.manager_code,
        'org_level',a.org_level,'mission',a.mission,'responsibilities',a.responsibilities,'kpis',a.kpis,
        'authority_level',a.authority_level,'oversight_mode',a.oversight_mode,'allowed_tools',a.allowed_tools,
        'daily_duties',a.daily_duties,'weekly_duties',a.weekly_duties,'monthly_duties',a.monthly_duties,
        'data_domains',a.data_domains,'escalation_rules',a.escalation_rules,'status',a.status,'sort_order',a.sort_order
      ) order by a.sort_order,a.department,a.title)
      from public.founder_ai_agents a
      where a.status<>'retired'
    ),'[]'::jsonb),
    'department_briefs',coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',b.id,'department',b.department,'lead_agent_code',b.lead_agent_code,'brief_type',b.brief_type,
        'status',b.status,'model',b.model,'summary',b.summary,'metrics',b.metrics,'created_at',b.created_at
      ) order by b.created_at desc)
      from (select * from public.founder_department_briefs order by created_at desc limit 100) b
    ),'[]'::jsonb)
  );
end $function$
;
revoke all on function public.mw_founder_ai_playbooks_snapshot() from public,anon,authenticated,service_role;
grant execute on function public.mw_founder_ai_playbooks_snapshot() to authenticated;
