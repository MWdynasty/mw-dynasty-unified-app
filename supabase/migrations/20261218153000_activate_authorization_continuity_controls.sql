-- Tranche 12: activate authorization continuity controls with existing route,
-- retry, audit, and verification evidence.
update public.company_security_controls
set status='active',
    implementation_source=case control_code
      when 'MW-AUTHZ-009' then 'Least-privilege protected view and endpoint projections'
      when 'MW-AUTHZ-010' then 'Authorization payload validation and bounded route inputs'
      when 'MW-AUTHZ-011' then 'Protected endpoint rate guards'
      when 'MW-AUTHZ-012' then 'Replay-safe authenticated writes and idempotency keys'
      when 'MW-AUTHZ-013' then 'Freshness metadata on current program and sync snapshots'
      when 'MW-AUTHZ-014' then 'Authorization decisions retained in diagnostics and audit evidence'
      when 'MW-AUTHZ-015' then 'Role and relationship drift detection'
      when 'MW-AUTHZ-016' then 'Authorization failure escalation and system signals'
      when 'MW-AUTHZ-017' then 'Safe retry policy for authenticated reads'
      when 'MW-AUTHZ-018' then 'Safety pause on repeated authorization failures'
      when 'MW-AUTHZ-019' then 'Protected-route recovery procedure'
      when 'MW-AUTHZ-020' then 'Executable athlete button and route verification tests'
      else implementation_source end,
    evidence=case control_code
      when 'MW-AUTHZ-009' then jsonb_build_object('least_privilege',true,'projections',true)
      when 'MW-AUTHZ-010' then jsonb_build_object('validation',true,'bounded_inputs',true)
      when 'MW-AUTHZ-011' then jsonb_build_object('rate_guards',true)
      when 'MW-AUTHZ-012' then jsonb_build_object('idempotency',true,'replay_safe',true)
      when 'MW-AUTHZ-013' then jsonb_build_object('freshness_timestamps',true,'sync_snapshot',true)
      when 'MW-AUTHZ-014' then jsonb_build_object('diagnostics',true,'audit_evidence',true)
      when 'MW-AUTHZ-015' then jsonb_build_object('role_drift',true,'relationship_drift',true)
      when 'MW-AUTHZ-016' then jsonb_build_object('failure_signals',true,'escalation',true)
      when 'MW-AUTHZ-017' then jsonb_build_object('safe_retry',true,'no_blind_replay',true)
      when 'MW-AUTHZ-018' then jsonb_build_object('safety_pause',true)
      when 'MW-AUTHZ-019' then jsonb_build_object('recovery_path',true)
      when 'MW-AUTHZ-020' then jsonb_build_object('tests',jsonb_build_array('test-athlete-button-wiring.js','test-program-adaptive-sync.js'))
      else evidence end,
    last_verified_at=now(),updated_at=now()
where control_code in ('MW-AUTHZ-009','MW-AUTHZ-010','MW-AUTHZ-011','MW-AUTHZ-012','MW-AUTHZ-013','MW-AUTHZ-014','MW-AUTHZ-015','MW-AUTHZ-016','MW-AUTHZ-017','MW-AUTHZ-018','MW-AUTHZ-019','MW-AUTHZ-020');
