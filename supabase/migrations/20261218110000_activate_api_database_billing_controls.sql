-- Tranche 3: activate API, database/privacy, and billing controls.
update public.company_security_controls
set status='active',
    implementation_source=case control_code
      when 'MW-API-001' then 'Unified API auth and request guardrails'
      when 'MW-API-002' then 'Sanitized diagnostics and request tracing'
      when 'MW-API-003' then 'Safe-read retry semantics in mw-resilience'
      when 'MW-API-004' then 'No blind replay for state-changing requests'
      when 'MW-DB-001' then 'Supabase RLS policies and guarded RPCs'
      when 'MW-DB-002' then 'Founder security posture snapshot'
      when 'MW-DB-003' then 'Transactional writes and reconciliation RPCs'
      when 'MW-DB-004' then 'Default-deny protected table policies'
      when 'MW-BILL-001' then 'Server-authoritative membership entitlements'
      when 'MW-BILL-002' then 'Billing integrity audit and transition records'
      when 'MW-BILL-003' then 'Provider transition reconciliation and expiry cleanup'
      when 'MW-BILL-004' then 'Fail-closed paid access gates'
      else implementation_source end,
    evidence=case control_code
      when 'MW-API-001' then jsonb_build_object('server_auth',true,'request_limits',true,'sanitized_errors',true)
      when 'MW-API-002' then jsonb_build_object('diagnostics',true,'request_ids',true,'sensitive_fields_scrubbed',true)
      when 'MW-API-003' then jsonb_build_object('retry_scope','safe reads only')
      when 'MW-API-004' then jsonb_build_object('consequential_write_replay',false)
      when 'MW-DB-001' then jsonb_build_object('rls',true,'guarded_rpcs',true)
      when 'MW-DB-002' then jsonb_build_object('snapshot_function','mw_founder_security_snapshot')
      when 'MW-DB-003' then jsonb_build_object('transactional',true,'reconciliation',true)
      when 'MW-DB-004' then jsonb_build_object('default_deny',true,'anon_revoked',true)
      when 'MW-BILL-001' then jsonb_build_object('provider_verified',true,'client_claims_not_authoritative',true)
      when 'MW-BILL-002' then jsonb_build_object('integrity_audit',true,'transition_evidence',true)
      when 'MW-BILL-003' then jsonb_build_object('stale_transition_cleanup',true,'provider_reconciliation',true)
      when 'MW-BILL-004' then jsonb_build_object('no_payment_no_access',true,'fail_closed',true)
      else evidence end,
    last_verified_at=now(),updated_at=now()
where control_code in ('MW-API-001','MW-API-002','MW-API-003','MW-API-004','MW-DB-001','MW-DB-002','MW-DB-003','MW-DB-004','MW-BILL-001','MW-BILL-002','MW-BILL-003','MW-BILL-004');
