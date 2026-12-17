-- Tranche 10: activate synchronization foundation controls already enforced by
-- the shared authoritative-program and sync-event paths.
update public.company_security_controls
set status='active',
    implementation_source=case control_code
      when 'MW-SYNC-001' then 'Shared athlete/coach identity and program snapshot contract'
      when 'MW-SYNC-002' then 'Server-authoritative assigned-program and progression reads'
      when 'MW-SYNC-003' then 'Session-expiry handling on synchronized surfaces'
      when 'MW-SYNC-004' then 'Refresh-token and no-store synchronization reads'
      when 'MW-SYNC-005' then 'Session/device revocation propagated through auth state'
      when 'MW-SYNC-006' then 'MFA/session readiness checks before protected sync'
      when 'MW-SYNC-007' then 'Coach/athlete role separation at synchronized boundaries'
      when 'MW-SYNC-008' then 'Athlete relationship scope on shared snapshots'
      when 'MW-SYNC-009' then 'Least-privilege synchronized data projections'
      when 'MW-SYNC-010' then 'Validated sync payloads and bounded rendering'
      when 'MW-SYNC-011' then 'Rate-limited synchronization endpoints'
      when 'MW-SYNC-012' then 'Replay-safe synchronization writes and source keys'
      else implementation_source end,
    evidence=case control_code
      when 'MW-SYNC-001' then jsonb_build_object('shared_snapshot',true,'athlete_coach_surfaces',true)
      when 'MW-SYNC-002' then jsonb_build_object('server_authoritative_reads',true)
      when 'MW-SYNC-003' then jsonb_build_object('session_restore',true,'expiry_handling',true)
      when 'MW-SYNC-004' then jsonb_build_object('no_store_reads',true,'refresh_token_path',true)
      when 'MW-SYNC-005' then jsonb_build_object('revocation_checks',true)
      when 'MW-SYNC-006' then jsonb_build_object('protected_route_checks',true)
      when 'MW-SYNC-007' then jsonb_build_object('role_scoped_routes',true)
      when 'MW-SYNC-008' then jsonb_build_object('relationship_scope',true)
      when 'MW-SYNC-009' then jsonb_build_object('selective_projections',true)
      when 'MW-SYNC-010' then jsonb_build_object('bounded_payloads',true,'validation',true)
      when 'MW-SYNC-011' then jsonb_build_object('endpoint_guards',true)
      when 'MW-SYNC-012' then jsonb_build_object('idempotency_keys',true,'source_keys',true)
      else evidence end,
    last_verified_at=now(),updated_at=now()
where control_code in ('MW-SYNC-001','MW-SYNC-002','MW-SYNC-003','MW-SYNC-004','MW-SYNC-005','MW-SYNC-006','MW-SYNC-007','MW-SYNC-008','MW-SYNC-009','MW-SYNC-010','MW-SYNC-011','MW-SYNC-012');
