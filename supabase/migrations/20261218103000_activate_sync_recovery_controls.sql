-- Tranche 2: activate synchronization/recovery controls with existing evidence.
update public.company_security_controls
set status='active',
    implementation_source=case control_code
      when 'MW-SYNC-017' then 'mw-resilience safe-read retry policy'
      when 'MW-SYNC-018' then 'Founder autonomy failure safety stop'
      when 'MW-SYNC-019' then 'Authoritative program refresh and recovery paths'
      when 'MW-SYNC-020' then 'test-program-adaptive-sync + athlete button wiring tests'
      when 'MW-REC-017' then 'mw-resilience controlled retry semantics'
      when 'MW-REC-018' then 'Founder autonomous failure circuit breaker'
      when 'MW-REC-019' then 'Service/session recovery paths'
      when 'MW-REC-020' then 'Automated regression and security baseline tests'
      else implementation_source end,
    evidence=case control_code
      when 'MW-SYNC-017' then jsonb_build_object('safe_reads_retry',true,'writes_replayed',false)
      when 'MW-SYNC-018' then jsonb_build_object('failure_threshold','five consecutive autonomous failures','automation_pauses',true)
      when 'MW-SYNC-019' then jsonb_build_object('authoritative_refresh',true,'stale_assignment_prevented',true)
      when 'MW-SYNC-020' then jsonb_build_object('tests',jsonb_build_array('test-program-adaptive-sync.js','test-athlete-button-wiring.js'))
      when 'MW-REC-017' then jsonb_build_object('retry_scope','safe reads only')
      when 'MW-REC-018' then jsonb_build_object('automatic_pause_on_repeated_failure',true)
      when 'MW-REC-019' then jsonb_build_object('session_refresh',true,'reconnect',true)
      when 'MW-REC-020' then jsonb_build_object('automated_verification',true)
      else evidence end,
    last_verified_at=now(),updated_at=now()
where control_code in ('MW-SYNC-017','MW-SYNC-018','MW-SYNC-019','MW-SYNC-020','MW-REC-017','MW-REC-018','MW-REC-019','MW-REC-020');
