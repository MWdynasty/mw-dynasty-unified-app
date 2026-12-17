-- Tranche 4: activate AI governance and monitoring/audit controls.
update public.company_security_controls
set status='active',
    implementation_source=case control_code
      when 'MW-AI-001' then 'Authenticated Founder AI and Coach MW server routes'
      when 'MW-AI-002' then 'Founder AI task/run/approval data model'
      when 'MW-AI-003' then 'Founder AI autonomy safe-task policy'
      when 'MW-AI-004' then 'Founder approval gates for consequential actions'
      when 'MW-OBS-001' then 'Founder security and audit snapshot'
      when 'MW-OBS-002' then 'Founder AI runs, tasks, approvals, and evidence'
      when 'MW-OBS-003' then 'Launch diagnostics and security incident promotion'
      when 'MW-OBS-004' then 'Founder risk register and launch gates'
      else implementation_source end,
    evidence=case control_code
      when 'MW-AI-001' then jsonb_build_object('authenticated_routes',true,'founder_auth_required',true)
      when 'MW-AI-002' then jsonb_build_object('task_traceability',true,'run_evidence',true,'approval_records',true)
      when 'MW-AI-003' then jsonb_build_object('safe_mode','analysis_drafting_testing','daily_cap',true)
      when 'MW-AI-004' then jsonb_build_object('human_approval',true,'blocked_actions',jsonb_build_array('production','billing','destructive_security','methodology'))
      when 'MW-OBS-001' then jsonb_build_object('snapshot','mw_founder_security_snapshot','control_registry',true)
      when 'MW-OBS-002' then jsonb_build_object('tables',jsonb_build_array('founder_ai_tasks','founder_ai_runs','founder_approvals'))
      when 'MW-OBS-003' then jsonb_build_object('sanitized_diagnostics',true,'incident_promotion',true)
      when 'MW-OBS-004' then jsonb_build_object('risk_register',true,'launch_gates',true)
      else evidence end,
    last_verified_at=now(),updated_at=now()
where control_code in ('MW-AI-001','MW-AI-002','MW-AI-003','MW-AI-004','MW-OBS-001','MW-OBS-002','MW-OBS-003','MW-OBS-004');
