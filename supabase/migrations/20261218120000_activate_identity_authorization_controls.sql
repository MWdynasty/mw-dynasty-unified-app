-- Tranche 5: activate identity/session and authorization controls.
update public.company_security_controls
set status='active',
    implementation_source=case control_code
      when 'MW-ID-005' then 'Session revocation and sign-out paths'
      when 'MW-ID-007' then 'Role-aware session and account context'
      when 'MW-ID-008' then 'Coach-athlete assignment authorization'
      when 'MW-ID-009' then 'Least-privilege role and entitlement gates'
      when 'MW-ID-010' then 'Validated profile and identity inputs'
      when 'MW-AUTHZ-005' then 'Coach/athlete relationship guards'
      when 'MW-AUTHZ-006' then 'Founder-only privileged routes'
      when 'MW-AUTHZ-007' then 'Feature and membership entitlement gates'
      when 'MW-AUTHZ-008' then 'Server-side ownership checks'
      else implementation_source end,
    evidence=case control_code
      when 'MW-ID-005' then jsonb_build_object('revocation_paths',true,'sign_out',true)
      when 'MW-ID-007' then jsonb_build_object('server_role_context',true)
      when 'MW-ID-008' then jsonb_build_object('assignment_scope',true)
      when 'MW-ID-009' then jsonb_build_object('least_privilege',true,'entitlement_gates',true)
      when 'MW-ID-010' then jsonb_build_object('validated_inputs',true,'bounded_fields',true)
      when 'MW-AUTHZ-005' then jsonb_build_object('relationship_guard',true)
      when 'MW-AUTHZ-006' then jsonb_build_object('founder_only',true,'fail_closed',true)
      when 'MW-AUTHZ-007' then jsonb_build_object('feature_matrix',true,'membership_gate',true)
      when 'MW-AUTHZ-008' then jsonb_build_object('ownership_check',true,'client_claims_not_authoritative',true)
      else evidence end,
    last_verified_at=now(),updated_at=now()
where control_code in ('MW-ID-005','MW-ID-007','MW-ID-008','MW-ID-009','MW-ID-010','MW-AUTHZ-005','MW-AUTHZ-006','MW-AUTHZ-007','MW-AUTHZ-008');
