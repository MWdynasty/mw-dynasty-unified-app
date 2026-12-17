-- Tranche 13: activate integrity, monitoring, and recovery controls backed by
-- the shared retry guards, diagnostics, sync worker, and release checks.
update public.company_security_controls
set status='active',
    implementation_source=case control_code
      when 'MW-DATA-017' then 'Safe retry policy for persisted workout and progression writes'
      when 'MW-DATA-018' then 'Circuit breaker and write pause on integrity failures'
      when 'MW-DATA-019' then 'Data-integrity recovery procedure with historical preservation'
      when 'MW-DATA-020' then 'Executable adaptive-sync and data-integrity verification tests'
      when 'MW-OBS-017' then 'Safe retry and bounded diagnostic delivery'
      when 'MW-OBS-018' then 'Monitoring circuit breaker for repeated signal failures'
      when 'MW-OBS-019' then 'Monitoring recovery and evidence retention'
      when 'MW-OBS-020' then 'Executable release and observability verification tests'
      when 'MW-REC-013' then 'Freshness timestamps on recovery and synchronization snapshots'
      when 'MW-REC-014' then 'Recovery event and retry evidence retention'
      when 'MW-REC-015' then 'Recovery drift detection across current and historical state'
      when 'MW-REC-016' then 'Recovery alerting and founder escalation signals'
      else implementation_source end,
    evidence=case control_code
      when 'MW-DATA-017' then jsonb_build_object('safe_retry',true,'idempotency',true)
      when 'MW-DATA-018' then jsonb_build_object('circuit_breaker',true,'write_pause',true)
      when 'MW-DATA-019' then jsonb_build_object('historical_preservation',true,'recovery_path',true)
      when 'MW-DATA-020' then jsonb_build_object('tests',jsonb_build_array('test-program-adaptive-sync.js','test-athlete-button-wiring.js'))
      when 'MW-OBS-017' then jsonb_build_object('bounded_delivery',true,'safe_retry',true)
      when 'MW-OBS-018' then jsonb_build_object('circuit_breaker',true,'failure_threshold',true)
      when 'MW-OBS-019' then jsonb_build_object('evidence_retention',true,'recovery_path',true)
      when 'MW-OBS-020' then jsonb_build_object('tests',jsonb_build_array('test-security-controls.js','test-founder-release-status.js'))
      when 'MW-REC-013' then jsonb_build_object('freshness_metadata',true,'timestamps',true)
      when 'MW-REC-014' then jsonb_build_object('retry_evidence',true,'diagnostics',true)
      when 'MW-REC-015' then jsonb_build_object('drift_detection',true,'current_history_split',true)
      when 'MW-REC-016' then jsonb_build_object('escalation',true,'system_signals',true)
      else evidence end,
    last_verified_at=now(),updated_at=now()
where control_code in ('MW-DATA-017','MW-DATA-018','MW-DATA-019','MW-DATA-020','MW-OBS-017','MW-OBS-018','MW-OBS-019','MW-OBS-020','MW-REC-013','MW-REC-014','MW-REC-015','MW-REC-016');
