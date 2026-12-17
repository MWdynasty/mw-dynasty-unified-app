-- Tranche 9: activate verified screen-load, navigation and regression controls.
-- These controls are backed by no-store reads, authoritative refresh hooks,
-- explicit view routing, and the repository's executable UI regression suite.
update public.company_security_controls
set status='active',
    implementation_source=case control_code
      when 'MW-API-005' then 'Bounded no-store API reads with explicit error states'
      when 'MW-API-006' then 'Authoritative current-program refresh and stale-session labeling'
      when 'MW-API-007' then 'Explicit Athlete/Coach view router with safe fallback navigation'
      when 'MW-API-008' then 'Executable button-wiring and navigation regression tests'
      when 'MW-API-009' then 'Versioned asset loading and service-worker cache invalidation'
      when 'MW-API-010' then 'Degraded visual shells for unavailable progression data'
      when 'MW-API-011' then 'Refresh-event deduplication and sync snapshot fan-out'
      when 'MW-API-012' then 'Mobile tap-target and protected-view wiring verification'
      when 'MW-REC-009' then 'Screen-load recovery through retryable current-state refresh'
      when 'MW-REC-010' then 'Stale workout disclosure when only historical data exists'
      when 'MW-REC-011' then 'Safe route fallback when a requested view is unavailable'
      when 'MW-REC-012' then 'Release regression gate covering adaptive sync and progression'
      else implementation_source end,
    evidence=case control_code
      when 'MW-API-005' then jsonb_build_object('cache_control','no-store','error_fallbacks',true)
      when 'MW-API-006' then jsonb_build_object('authoritative_program_refresh',true,'sync_event',true)
      when 'MW-API-007' then jsonb_build_object('openView',true,'popstate',true,'fallback_view','home')
      when 'MW-API-008' then jsonb_build_object('tests',jsonb_build_array('test-athlete-button-wiring.js','test-performance-progression.js'))
      when 'MW-API-009' then jsonb_build_object('versioned_assets',true,'service_worker_cache_key',true)
      when 'MW-API-010' then jsonb_build_object('empty_states',true,'degraded_shell',true)
      when 'MW-API-011' then jsonb_build_object('mwPublishSync',true,'refresh_deduplication',true)
      when 'MW-API-012' then jsonb_build_object('mobile_layout_tests',true,'tap_targets',true)
      when 'MW-REC-009' then jsonb_build_object('retryable_refresh',true,'no_blind_write_replay',true)
      when 'MW-REC-010' then jsonb_build_object('historical_label',true,'latest_timestamp',true)
      when 'MW-REC-011' then jsonb_build_object('safe_fallback',true,'protected_views',true)
      when 'MW-REC-012' then jsonb_build_object('tests',jsonb_build_array('test-program-adaptive-sync.js','test-athlete-button-wiring.js'))
      else evidence end,
    last_verified_at=now(),updated_at=now()
where control_code in ('MW-API-005','MW-API-006','MW-API-007','MW-API-008','MW-API-009','MW-API-010','MW-API-011','MW-API-012','MW-REC-009','MW-REC-010','MW-REC-011','MW-REC-012');
