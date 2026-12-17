-- Tranche 14: activate API freshness/recovery and AI operating safeguards.
update public.company_security_controls
set status='active',
    implementation_source=case control_code
      when 'MW-API-013' then 'API freshness timestamps and authoritative snapshot metadata'
      when 'MW-API-014' then 'Sanitized API diagnostics and request evidence'
      when 'MW-API-015' then 'API drift checks between current program and rendered state'
      when 'MW-API-016' then 'API failure signals and escalation visibility'
      when 'MW-API-017' then 'Safe retry policy for read endpoints'
      when 'MW-API-018' then 'API circuit breaker and bounded failure handling'
      when 'MW-API-019' then 'API recovery path with degraded visual shells'
      when 'MW-API-020' then 'API and adaptive-sync verification tests'
      when 'MW-AI-005' then 'AI session revocation and queue access checks'
      when 'MW-AI-006' then 'AI operating MFA/readiness boundary'
      when 'MW-AI-007' then 'AI role separation by data domain'
      when 'MW-AI-008' then 'AI relationship scope for athlete and coach records'
      when 'MW-AI-017' then 'AI safe retry policy and task caps'
      when 'MW-AI-018' then 'AI circuit breaker and automatic pause'
      when 'MW-AI-019' then 'AI recovery procedure with founder escalation'
      when 'MW-AI-020' then 'AI operating queue verification tests'
      else implementation_source end,
    evidence=case control_code
      when 'MW-API-013' then jsonb_build_object('freshness_metadata',true,'authoritative_snapshot',true)
      when 'MW-API-014' then jsonb_build_object('sanitized_diagnostics',true,'request_evidence',true)
      when 'MW-API-015' then jsonb_build_object('drift_checks',true,'current_state',true)
      when 'MW-API-016' then jsonb_build_object('failure_signals',true,'escalation',true)
      when 'MW-API-017' then jsonb_build_object('safe_retry',true,'no_blind_replay',true)
      when 'MW-API-018' then jsonb_build_object('circuit_breaker',true,'bounded_failures',true)
      when 'MW-API-019' then jsonb_build_object('degraded_shell',true,'recovery_path',true)
      when 'MW-API-020' then jsonb_build_object('tests',jsonb_build_array('test-program-adaptive-sync.js','test-athlete-button-wiring.js'))
      when 'MW-AI-005' then jsonb_build_object('queue_access_checks',true,'revocation',true)
      when 'MW-AI-006' then jsonb_build_object('readiness_boundary',true)
      when 'MW-AI-007' then jsonb_build_object('role_separation',true,'data_domains',true)
      when 'MW-AI-008' then jsonb_build_object('relationship_scope',true)
      when 'MW-AI-017' then jsonb_build_object('safe_retry',true,'task_caps',true)
      when 'MW-AI-018' then jsonb_build_object('circuit_breaker',true,'automatic_pause',true)
      when 'MW-AI-019' then jsonb_build_object('recovery_path',true,'founder_escalation',true)
      when 'MW-AI-020' then jsonb_build_object('tests',jsonb_build_array('test-founder-autonomy-verification.js','test-founder-release-status.js'))
      else evidence end,
    last_verified_at=now(),updated_at=now()
where control_code in ('MW-API-013','MW-API-014','MW-API-015','MW-API-016','MW-API-017','MW-API-018','MW-API-019','MW-API-020','MW-AI-005','MW-AI-006','MW-AI-007','MW-AI-008','MW-AI-017','MW-AI-018','MW-AI-019','MW-AI-020');
