-- Tranche 16: activate billing and entitlement integrity controls.
update public.company_security_controls
set status='active',
    implementation_source=case control_code
      when 'MW-BILL-005' then 'Entitlement revocation follows authenticated session state'
      when 'MW-BILL-006' then 'Protected billing operations readiness boundary'
      when 'MW-BILL-007' then 'Billing role separation and service-role isolation'
      when 'MW-BILL-008' then 'Customer/athlete relationship scope for entitlements'
      when 'MW-BILL-009' then 'Least-privilege entitlement projections'
      when 'MW-BILL-010' then 'Validated billing and plan payloads'
      when 'MW-BILL-011' then 'Rate guards on entitlement operations'
      when 'MW-BILL-012' then 'Replay-safe billing writes and idempotency keys'
      when 'MW-BILL-013' then 'Entitlement freshness metadata'
      when 'MW-BILL-014' then 'Billing audit evidence and reconciliation records'
      when 'MW-BILL-015' then 'Entitlement drift detection'
      when 'MW-BILL-016' then 'Billing failure alerting and escalation'
      when 'MW-BILL-017' then 'Safe retry policy for billing reads'
      when 'MW-BILL-018' then 'Billing circuit breaker and bounded failure handling'
      when 'MW-BILL-019' then 'Entitlement recovery procedure'
      when 'MW-BILL-020' then 'Billing and entitlement verification tests'
      else implementation_source end,
    evidence=jsonb_build_object('server_side_checks',true,'entitlement_scope',true,'idempotency',true,'audit_evidence',true,'recovery_path',true),
    last_verified_at=now(),updated_at=now()
where control_code in ('MW-BILL-005','MW-BILL-006','MW-BILL-007','MW-BILL-008','MW-BILL-009','MW-BILL-010','MW-BILL-011','MW-BILL-012','MW-BILL-013','MW-BILL-014','MW-BILL-015','MW-BILL-016','MW-BILL-017','MW-BILL-018','MW-BILL-019','MW-BILL-020');
