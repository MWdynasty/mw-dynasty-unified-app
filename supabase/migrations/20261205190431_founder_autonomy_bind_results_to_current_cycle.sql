CREATE OR REPLACE FUNCTION public.mw_autonomy_record_task_result(p_task_id uuid, p_cycle_id uuid, p_output text, p_model text DEFAULT NULL::text, p_review jsonb DEFAULT NULL::jsonb, p_disposition text DEFAULT 'blocked_evidence'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_task public.founder_ai_tasks%rowtype;
  v_agent public.founder_ai_agents%rowtype;
  v_disposition text;
  v_status text;
  v_total integer;
  v_done integer;
  v_blocked integer;
  v_approval integer;
  v_failed integer;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;

  v_disposition:=case
    when p_disposition in ('completed_internal','blocked_evidence','founder_required','specialist_required') then p_disposition
    else 'blocked_evidence'
  end;

  select * into v_task from public.founder_ai_tasks where id=p_task_id for update;
  if not found or v_task.status<>'in_progress' or (v_task.metadata->>'autonomy_cycle_id') is distinct from p_cycle_id::text or coalesce(v_task.requires_approval,false) then
    return jsonb_build_object('updated',false,'reason','Task is not eligible for autonomous result recording.');
  end if;
  select * into v_agent from public.founder_ai_agents where code=v_task.agent_code;

  v_status:=case
    when v_disposition='completed_internal' then 'completed'
    when v_disposition='founder_required' then 'waiting_approval'
    else 'blocked'
  end;

  update public.founder_ai_tasks
  set status=v_status,
      requires_approval=case when v_disposition='founder_required' then true else requires_approval end,
      approval_status=case when v_disposition='founder_required' then 'pending' else approval_status end,
      output_summary=left(coalesce(p_output,''),12000),
      completed_at=case when v_disposition='completed_internal' then now() else null end,
      metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object(
        'autonomous',true,'autonomy_cycle_id',p_cycle_id,'autonomy_result_at',now(),
        'autonomy_disposition',v_disposition
      ),
      updated_at=now()
  where id=p_task_id;

  insert into public.founder_ai_runs(task_id,agent_code,run_type,status,model,output_summary,metadata)
  values(
    p_task_id,v_task.agent_code,
    case when v_agent.authority_level='draft' then 'draft' else 'analysis' end,
    'completed',coalesce(nullif(p_model,''),'gpt-5.6-sol'),left(coalesce(p_output,''),12000),
    jsonb_build_object(
      'autonomous',true,'cycle_id',p_cycle_id,'department',v_task.department,
      'oversight_mode',v_agent.oversight_mode,'disposition',v_disposition,
      'review',coalesce(p_review,'{}'::jsonb)
    )
  );

  if p_review is not null and coalesce(p_review->>'reviewer_code','')<>'' then
    insert into public.founder_ai_runs(task_id,agent_code,run_type,status,model,output_summary,metadata)
    values(
      p_task_id,left(p_review->>'reviewer_code',120),'analysis','completed',
      coalesce(nullif(p_model,''),'gpt-5.6-sol'),
      left(coalesce(p_review->>'notes','Autonomous peer review completed.'),12000),
      jsonb_build_object(
        'autonomous',true,'cycle_id',p_cycle_id,'kind','peer_review',
        'approved',coalesce((p_review->>'approved')::boolean,true),'disposition',v_disposition
      )
    );
  end if;

  if v_disposition='founder_required' and not exists(
    select 1 from public.founder_approvals
    where task_id=p_task_id and status='pending'
  ) then
    insert into public.founder_approvals(
      task_id,objective_id,category,title,description,risk_level,status,requested_by_agent_code,requested_action
    )
    values(
      p_task_id,v_task.objective_id,'ai_task_approval',
      'Approve: '||left(v_task.title,140),
      left(coalesce(p_output,'Autonomous AI work requires Founder approval before proceeding.'),2000),
      case when v_task.priority='urgent' then 'critical' when v_task.priority='high' then 'high' else 'medium' end,
      'pending',v_task.agent_code,
      jsonb_build_object('task_id',p_task_id,'autonomy_cycle_id',p_cycle_id,'disposition',v_disposition)
    );
  end if;

  if v_disposition='specialist_required' then
    insert into public.founder_notifications(
      fingerprint,notification_type,severity,title,detail,entity_type,entity_id,action_view,status,metadata
    )
    values(
      'autonomy_specialist:'||p_task_id::text,'diagnostic','high',
      'Qualified specialist review required',
      left(v_task.title||' requires qualified human specialist review before an authoritative decision.',2000),
      'founder_ai_task',p_task_id::text,'ai','unread',
      jsonb_build_object('autonomy_cycle_id',p_cycle_id)
    )
    on conflict(fingerprint) do update
      set status='unread',updated_at=now(),detail=excluded.detail,metadata=excluded.metadata;
  end if;

  update public.founder_ai_autonomy_cycles
  set completed_count=completed_count+case when v_disposition='completed_internal' then 1 else 0 end,
      blocked_count=blocked_count+case when v_disposition in ('blocked_evidence','specialist_required') then 1 else 0 end,
      approval_count=approval_count+case when v_disposition='founder_required' then 1 else 0 end
  where id=p_cycle_id;

  select claimed_count,completed_count,blocked_count,approval_count,failed_count
  into v_total,v_done,v_blocked,v_approval,v_failed
  from public.founder_ai_autonomy_cycles
  where id=p_cycle_id;

  if coalesce(v_done,0)+coalesce(v_blocked,0)+coalesce(v_approval,0)+coalesce(v_failed,0)>=coalesce(v_total,0) then
    update public.founder_ai_autonomy_cycles
    set status=case
      when v_failed>0 and v_done=0 and v_blocked=0 and v_approval=0 then 'failed'
      when v_blocked>0 or v_approval>0 or v_failed>0 then 'partial'
      else 'completed'
    end,
    completed_at=now()
    where id=p_cycle_id;
  end if;

  update public.founder_ai_autonomy_config
  set consecutive_failures=0,last_cycle_at=now(),updated_at=now()
  where singleton=true;

  return jsonb_build_object('updated',true,'status',v_status,'disposition',v_disposition);
end
$function$
;
CREATE OR REPLACE FUNCTION public.mw_autonomy_fail_task(p_task_id uuid, p_cycle_id uuid, p_error text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_failures integer;
  v_title text;
  v_total integer;
  v_done integer;
  v_failed integer;
  v_consecutive integer;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;

  select
    coalesce((metadata->>'autonomy_failures')::integer,0)+1,
    title
  into v_failures,v_title
  from public.founder_ai_tasks
  where id=p_task_id and status='in_progress' and metadata->>'autonomy_cycle_id'=p_cycle_id::text
  for update;

  if not found then return false; end if;

  update public.founder_ai_tasks
  set status=case when v_failures>=3 then 'blocked' else 'queued' end,
      output_summary=case when v_failures>=3 then left('Autonomous execution paused after repeated failures: '||coalesce(p_error,'Unknown error'),12000) else output_summary end,
      metadata=coalesce(metadata,'{}'::jsonb) || jsonb_build_object(
        'autonomy_failures',v_failures,'autonomy_last_error',left(coalesce(p_error,'Unknown error'),1500),
        'autonomy_last_failed_at',now()
      ),
      updated_at=now()
  where id=p_task_id;

  update public.founder_ai_autonomy_cycles
  set failed_count=failed_count+1
  where id=p_cycle_id;

  select claimed_count,completed_count+blocked_count+approval_count,failed_count into v_total,v_done,v_failed
  from public.founder_ai_autonomy_cycles
  where id=p_cycle_id;

  if coalesce(v_done,0)+coalesce(v_failed,0) >= coalesce(v_total,0) then
    update public.founder_ai_autonomy_cycles
    set status=case when v_done>0 then 'partial' else 'failed' end,completed_at=now()
    where id=p_cycle_id;
  end if;

  update public.founder_ai_autonomy_config
  set consecutive_failures=consecutive_failures+1,last_cycle_at=now(),updated_at=now()
  where singleton=true
  returning consecutive_failures into v_consecutive;

  if v_failures>=3 then
    insert into public.founder_notifications(
      fingerprint,notification_type,severity,title,detail,entity_type,entity_id,action_view,status,metadata
    )
    values(
      'autonomy_task_blocked:'||p_task_id::text,'diagnostic','high',
      'AI employee task needs review',
      left(coalesce(v_title,'AI task')||' was blocked after three autonomous execution failures.',2000),
      'founder_ai_task',p_task_id::text,'ai','unread',
      jsonb_build_object('autonomy_cycle_id',p_cycle_id,'error',left(coalesce(p_error,''),1000))
    )
    on conflict (fingerprint) do update
      set status='unread',updated_at=now(),detail=excluded.detail,metadata=excluded.metadata;
  end if;

  if v_consecutive>=5 then
    update public.founder_ai_autonomy_config
    set enabled=false,
        paused_reason='Automatic safety pause after repeated autonomy failures. Founder review required.',
        updated_at=now()
    where singleton=true;
    insert into public.founder_notifications(
      fingerprint,notification_type,severity,title,detail,entity_type,entity_id,action_view,status,metadata
    )
    values(
      'autonomy_safety_pause','diagnostic','urgent',
      'AI Company autonomous loop paused itself',
      'Five consecutive autonomous task failures triggered the safety stop. Review the AI Company before resuming.',
      'founder_ai_autonomy','singleton','ai','unread',
      jsonb_build_object('cycle_id',p_cycle_id)
    )
    on conflict (fingerprint) do update
      set status='unread',updated_at=now(),detail=excluded.detail,metadata=excluded.metadata;
  end if;

  return true;
end
$function$
;
