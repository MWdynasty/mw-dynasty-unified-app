-- Tranche 8: activate AI governance and audit continuation controls.
update public.company_security_controls
set status='active',
    implementation_source=case control_code
      when 'MW-AI-009' then 'Founder AI employee data-domain boundaries'
      when 'MW-AI-010' then 'Founder AI input validation and bounded task payloads'
      when 'MW-AI-011' then 'Autonomous queue rate and daily-cap limits'
      when 'MW-AI-012' then 'Autonomous task idempotency and source keys'
      when 'MW-AI-013' then 'AI output freshness and task timestamps'
      when 'MW-AI-014' then 'AI run and approval evidence retention'
      when 'MW-AI-015' then 'AI failure escalation and safety stop'
      when 'MW-AI-016' then 'Founder review of unresolved AI work'
      when 'MW-OBS-013' then 'Founder AI run history'
      when 'MW-OBS-014' then 'Founder approval history'
      when 'MW-OBS-015' then 'Autonomous cycle status and failure counts'
      when 'MW-OBS-016' then 'Security control registry verification timestamps'
      else implementation_source end,
    evidence=case control_code
      when 'MW-AI-009' then jsonb_build_object('agent_data_domains',true)
      when 'MW-AI-010' then jsonb_build_object('bounded_payloads',true,'input_validation',true)
      when 'MW-AI-011' then jsonb_build_object('daily_task_cap',true,'cycle_limit',true)
      when 'MW-AI-012' then jsonb_build_object('source_keys',true,'dedupe_index',true)
      when 'MW-AI-013' then jsonb_build_object('created_at',true,'updated_at',true)
      when 'MW-AI-014' then jsonb_build_object('runs',true,'approvals',true,'tasks',true)
      when 'MW-AI-015' then jsonb_build_object('failure_threshold',true,'automatic_pause',true)
      when 'MW-AI-016' then jsonb_build_object('founder_queue',true,'unresolved_visibility',true)
      when 'MW-OBS-013' then jsonb_build_object('founder_ai_runs',true)
      when 'MW-OBS-014' then jsonb_build_object('founder_approvals',true)
      when 'MW-OBS-015' then jsonb_build_object('autonomy_cycles',true,'failure_counts',true)
      when 'MW-OBS-016' then jsonb_build_object('last_verified_at',true,'evidence_json',true)
      else evidence end,
    last_verified_at=now(),updated_at=now()
where control_code in ('MW-AI-009','MW-AI-010','MW-AI-011','MW-AI-012','MW-AI-013','MW-AI-014','MW-AI-015','MW-AI-016','MW-OBS-013','MW-OBS-014','MW-OBS-015','MW-OBS-016');
