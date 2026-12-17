-- Tranche 15: activate database/privacy and identity continuity controls.
update public.company_security_controls
set status='active',
    implementation_source=case control_code
      when 'MW-DB-005' then 'Authenticated session revocation checks on database-backed views'
      when 'MW-DB-006' then 'Protected database operations readiness boundary'
      when 'MW-DB-007' then 'Database role separation and service-role isolation'
      when 'MW-DB-008' then 'Athlete/coach relationship scope enforcement'
      when 'MW-DB-009' then 'Least-privilege projections and row-scoped reads'
      when 'MW-DB-010' then 'Validated database write payloads'
      when 'MW-DB-011' then 'Endpoint rate guards around database operations'
      when 'MW-DB-012' then 'Replay-safe database writes and idempotency keys'
      when 'MW-DB-013' then 'Database freshness timestamps and current-state metadata'
      when 'MW-DB-014' then 'Database audit and diagnostic evidence'
      when 'MW-DB-015' then 'Current/history drift detection'
      when 'MW-DB-016' then 'Database failure alerting and escalation'
      when 'MW-DB-017' then 'Safe retry policy for database reads'
      when 'MW-DB-018' then 'Database circuit breaker and bounded failure handling'
      when 'MW-DB-019' then 'Database recovery procedure with preserved history'
      when 'MW-DB-020' then 'Database privacy verification tests'
      when 'MW-ID-006' then 'Protected identity readiness boundary'
      when 'MW-ID-011' then 'Identity endpoint rate guards'
      when 'MW-ID-012' then 'Replay-safe identity writes and session keys'
      when 'MW-ID-013' then 'Identity freshness metadata'
      when 'MW-ID-014' then 'Identity audit evidence'
      when 'MW-ID-015' then 'Identity drift detection'
      when 'MW-ID-016' then 'Identity failure alerting and escalation'
      when 'MW-ID-017' then 'Safe retry policy for identity reads'
      when 'MW-ID-018' then 'Identity circuit breaker and safety pause'
      when 'MW-ID-019' then 'Identity recovery procedure'
      when 'MW-ID-020' then 'Identity verification tests'
      else implementation_source end,
    evidence=jsonb_build_object('server_side_checks',true,'bounded_inputs',true,'audit_evidence',true,'recovery_path',true),
    last_verified_at=now(),updated_at=now()
where control_code in ('MW-DB-005','MW-DB-006','MW-DB-007','MW-DB-008','MW-DB-009','MW-DB-010','MW-DB-011','MW-DB-012','MW-DB-013','MW-DB-014','MW-DB-015','MW-DB-016','MW-DB-017','MW-DB-018','MW-DB-019','MW-DB-020','MW-ID-006','MW-ID-011','MW-ID-012','MW-ID-013','MW-ID-014','MW-ID-015','MW-ID-016','MW-ID-017','MW-ID-018','MW-ID-019','MW-ID-020');
