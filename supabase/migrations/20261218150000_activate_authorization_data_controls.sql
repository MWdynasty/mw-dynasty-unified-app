-- Tranche 11: activate verified authorization/session and data-integrity controls.
update public.company_security_controls
set status='active',
    implementation_source=case control_code
      when 'MW-AUTHZ-003' then 'Server-side session expiry and protected-route checks'
      when 'MW-AUTHZ-004' then 'Refresh-token handling through authenticated API clients'
      when 'MW-DATA-005' then 'Validated workout and progression inputs'
      when 'MW-DATA-006' then 'Server-side ownership checks on athlete records'
      when 'MW-DATA-007' then 'Bounded numeric ranges for performance and strength data'
      when 'MW-DATA-008' then 'Normalized event and workout identity keys'
      when 'MW-DATA-009' then 'Duplicate-result prevention in synchronized writes'
      when 'MW-DATA-010' then 'Historical/current record separation'
      when 'MW-DATA-011' then 'Timezone-aware authoritative program dates'
      when 'MW-DATA-012' then 'Safe rendering and escaping of user-entered notes'
      else implementation_source end,
    evidence=case control_code
      when 'MW-AUTHZ-003' then jsonb_build_object('protected_routes',true,'session_expiry',true)
      when 'MW-AUTHZ-004' then jsonb_build_object('refresh_handling',true,'no_store',true)
      when 'MW-DATA-005' then jsonb_build_object('input_validation',true,'bounded_payloads',true)
      when 'MW-DATA-006' then jsonb_build_object('ownership_checks',true,'row_scope',true)
      when 'MW-DATA-007' then jsonb_build_object('numeric_bounds',true)
      when 'MW-DATA-008' then jsonb_build_object('workout_keys',true,'event_keys',true)
      when 'MW-DATA-009' then jsonb_build_object('dedupe',true,'idempotency',true)
      when 'MW-DATA-010' then jsonb_build_object('current_vs_history_labels',true)
      when 'MW-DATA-011' then jsonb_build_object('timezone_header',true,'authoritative_dates',true)
      when 'MW-DATA-012' then jsonb_build_object('escaped_rendering',true,'notes_bounded',true)
      else evidence end,
    last_verified_at=now(),updated_at=now()
where control_code in ('MW-AUTHZ-003','MW-AUTHZ-004','MW-DATA-005','MW-DATA-006','MW-DATA-007','MW-DATA-008','MW-DATA-009','MW-DATA-010','MW-DATA-011','MW-DATA-012');
