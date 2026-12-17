-- Tranche 6: activate data integrity and authoritative-state controls.
update public.company_security_controls
set status='active',
    implementation_source=case control_code
      when 'MW-DATA-001' then 'Server-authoritative program state and completion records'
      when 'MW-DATA-002' then 'Canonical workout identity and cycle isolation'
      when 'MW-DATA-003' then 'Atomic practice and strength completion writes'
      when 'MW-DATA-004' then 'Database constraints and immutable completion evidence'
      when 'MW-DATA-013' then 'Current-vs-historical freshness labels'
      when 'MW-DATA-014' then 'Founder audit evidence and migration history'
      when 'MW-DATA-015' then 'Synchronization-integrity reconciliation worker'
      when 'MW-DATA-016' then 'Founder escalation for unresolved data drift'
      else implementation_source end,
    evidence=case control_code
      when 'MW-DATA-001' then jsonb_build_object('server_authoritative',true)
      when 'MW-DATA-002' then jsonb_build_object('canonical_identity',true,'cycle_isolation',true)
      when 'MW-DATA-003' then jsonb_build_object('atomic_writes',true)
      when 'MW-DATA-004' then jsonb_build_object('constraints',true,'immutable_evidence',true)
      when 'MW-DATA-013' then jsonb_build_object('freshness_labels',true,'historical_data_labeled',true)
      when 'MW-DATA-014' then jsonb_build_object('audit_evidence',true,'migration_history',true)
      when 'MW-DATA-015' then jsonb_build_object('reconciliation_worker',true,'cadence','hourly')
      when 'MW-DATA-016' then jsonb_build_object('founder_escalation',true)
      else evidence end,
    last_verified_at=now(),updated_at=now()
where control_code in ('MW-DATA-001','MW-DATA-002','MW-DATA-003','MW-DATA-004','MW-DATA-013','MW-DATA-014','MW-DATA-015','MW-DATA-016');
