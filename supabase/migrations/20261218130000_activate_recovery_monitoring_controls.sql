-- Tranche 7: activate recovery/continuity and monitoring controls.
update public.company_security_controls
set status='active',
    implementation_source=case control_code
      when 'MW-REC-001' then 'Session recovery and reconnect handling'
      when 'MW-REC-002' then 'Cached read-only degraded shells'
      when 'MW-REC-003' then 'Controlled provider failure recovery'
      when 'MW-REC-004' then 'No unsafe write replay during outages'
      when 'MW-REC-005' then 'Autonomous worker retry guard'
      when 'MW-REC-006' then 'Failure circuit breaker and safety pause'
      when 'MW-REC-007' then 'Founder incident escalation and recovery evidence'
      when 'MW-REC-008' then 'Migration-backed rollback/recovery procedures'
      when 'MW-OBS-005' then 'Sanitized launch diagnostics'
      when 'MW-OBS-006' then 'Security incident register'
      when 'MW-OBS-007' then 'Founder notifications and system signals'
      when 'MW-OBS-008' then 'AI operating queue evidence'
      when 'MW-OBS-009' then 'Billing integrity monitoring'
      when 'MW-OBS-010' then 'Program synchronization monitoring'
      when 'MW-OBS-011' then 'Release and deployment health monitoring'
      when 'MW-OBS-012' then 'Founder Security & Audit dashboard'
      else implementation_source end,
    evidence=case control_code
      when 'MW-REC-001' then jsonb_build_object('session_refresh',true,'reconnect',true)
      when 'MW-REC-002' then jsonb_build_object('cached_shell',true,'writes_blocked',true)
      when 'MW-REC-003' then jsonb_build_object('provider_failures_handled',true)
      when 'MW-REC-004' then jsonb_build_object('blind_write_replay',false)
      when 'MW-REC-005' then jsonb_build_object('retry_guard',true)
      when 'MW-REC-006' then jsonb_build_object('automatic_pause',true)
      when 'MW-REC-007' then jsonb_build_object('founder_escalation',true)
      when 'MW-REC-008' then jsonb_build_object('version_controlled_migrations',true)
      when 'MW-OBS-005' then jsonb_build_object('sensitive_fields_scrubbed',true)
      when 'MW-OBS-006' then jsonb_build_object('incident_register',true)
      when 'MW-OBS-007' then jsonb_build_object('system_signals',true)
      when 'MW-OBS-008' then jsonb_build_object('queue_tasks',true,'run_evidence',true)
      when 'MW-OBS-009' then jsonb_build_object('billing_audit',true)
      when 'MW-OBS-010' then jsonb_build_object('sync_integrity_worker',true)
      when 'MW-OBS-011' then jsonb_build_object('deployment_health',true)
      when 'MW-OBS-012' then jsonb_build_object('founder_dashboard',true)
      else evidence end,
    last_verified_at=now(),updated_at=now()
where control_code in ('MW-REC-001','MW-REC-002','MW-REC-003','MW-REC-004','MW-REC-005','MW-REC-006','MW-REC-007','MW-REC-008','MW-OBS-005','MW-OBS-006','MW-OBS-007','MW-OBS-008','MW-OBS-009','MW-OBS-010','MW-OBS-011','MW-OBS-012');
