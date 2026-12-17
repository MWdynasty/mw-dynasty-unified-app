-- Activate only controls with current production enforcement/evidence.
update public.company_security_controls
set status='active',
    implementation_source=case control_code
      when 'MW-ID-001' then 'Founder security snapshot + account identity records'
      when 'MW-ID-002' then 'Server-side auth/session validation'
      when 'MW-ID-003' then 'Supabase Auth session expiry and refresh handling'
      when 'MW-ID-004' then 'Founder/Athlete/Coach token refresh paths'
      when 'MW-AUTHZ-001' then 'Founder auth + role/entitlement guards'
      when 'MW-AUTHZ-002' then 'Coach assignment relationship checks'
      when 'MW-SYNC-013' then 'Athlete authoritative program snapshot + freshness metadata'
      when 'MW-SYNC-014' then 'Founder AI task/run/audit evidence tables'
      when 'MW-SYNC-015' then 'Hourly Founder AI synchronization-integrity worker'
      when 'MW-SYNC-016' then 'Founder operating queue and approval escalation'
      else implementation_source end,
    evidence=case control_code
      when 'MW-ID-001' then jsonb_build_object('verified_by','founder_security_snapshot','fail_behavior','deny_unknown_identity')
      when 'MW-ID-002' then jsonb_build_object('verified_by','server_auth_middleware','fail_behavior','401_or_403')
      when 'MW-ID-003' then jsonb_build_object('verified_by','session_expiry','fail_behavior','reauthenticate')
      when 'MW-ID-004' then jsonb_build_object('verified_by','refresh_token_paths','fail_behavior','preserve_session_without_privilege')
      when 'MW-AUTHZ-001' then jsonb_build_object('verified_by','founder_auth_and_entitlement_guards','fail_behavior','fail_closed')
      when 'MW-AUTHZ-002' then jsonb_build_object('verified_by','coach_athlete_assignment_scope','fail_behavior','deny_unrelated_athlete')
      when 'MW-SYNC-013' then jsonb_build_object('verified_by','mw_authoritative_sync','freshness_required',true)
      when 'MW-SYNC-014' then jsonb_build_object('verified_by','founder_ai_tasks_and_runs','retention','database_audit')
      when 'MW-SYNC-015' then jsonb_build_object('verified_by','founder_sync_integrity_worker','cadence','hourly')
      when 'MW-SYNC-016' then jsonb_build_object('verified_by','founder_operating_queue','human_escalation',true)
      else evidence end,
    last_verified_at=now(),updated_at=now()
where control_code in ('MW-ID-001','MW-ID-002','MW-ID-003','MW-ID-004','MW-AUTHZ-001','MW-AUTHZ-002','MW-SYNC-013','MW-SYNC-014','MW-SYNC-015','MW-SYNC-016');
