-- Expire old Founder-entered release evidence so Launch Readiness cannot
-- present stale manual/external checks as current green verification.
CREATE OR REPLACE FUNCTION public.mw_founder_launch_readiness()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_billing jsonb;
  v_billing_failures integer := 0;
  v_diag integer := 0;
  v_required integer := 0;
  v_verified integer := 0;
begin
  if auth.uid() is null or not private.mw_is_founder() then
    raise exception 'Founder / Owner access required' using errcode='42501';
  end if;

  -- These two seeded gates described architecture/source review, but the SQL
  -- readiness function had no live evaluator for them. Remove their inherited
  -- green state and require a dated Founder review instead.
  update public.founder_launch_gates
  set verification_source='manual',
      status='pending',
      evidence='Previous status was seeded from an architecture/source assertion and was not live-verified. Review the current release and record evidence.',
      verified_at=null,
      verified_by=null,
      updated_at=now()
  where gate_code in ('code_integrity','coach_payment_gate')
    and status='verified'
    and verification_source='automated';

  -- External setup/build evidence must be reconfirmed daily. Manual review
  -- evidence expires after seven days. Automated checks refresh below.
  update public.founder_launch_gates
  set status='pending',
      evidence=concat('Previous verification expired (',verification_source,'); recheck this gate and record current evidence.'),
      verified_at=null,
      verified_by=null,
      updated_at=now()
  where status='verified'
    and gate_code<>'founder_go_live'
    and (verified_at is null
      or (verification_source='external' and verified_at < now()-interval '24 hours')
      or (verification_source='manual' and verified_at < now()-interval '7 days'));

  update public.founder_launch_gates
  set status='pending',
      evidence='Founder approval expired after 24 hours; review current readiness and approve again.',
      verified_at=null,
      verified_by=null,
      updated_at=now()
  where gate_code='founder_go_live'
    and status='verified'
    and (verified_at is null or verified_at < now()-interval '24 hours');

  v_billing := private.mw_billing_integrity_audit();

  select coalesce(sum(
    case
      when key in ('checked_at','internal_test_coach_entitlements') then 0
      when jsonb_typeof(value)='number' then greatest(0,(value #>> '{}')::integer)
      else 0
    end
  ),0)
  into v_billing_failures
  from jsonb_each(v_billing);

  select count(*) into v_diag
  from public.launch_diagnostics
  where severity='error' and created_at>now()-interval '24 hours';

  update public.founder_launch_gates
  set status=case when v_billing_failures=0 then 'verified' else 'blocked' end,
      evidence=case when v_billing_failures=0
                    then concat('All production billing integrity invariants are zero. Internal test Coach entitlements: ',coalesce(v_billing->>'internal_test_coach_entitlements','0'),'.')
                    else concat(v_billing_failures,' production billing integrity violations detected.') end,
      verified_at=case when v_billing_failures=0 then now() else null end,
      updated_at=now()
  where gate_code='billing_integrity';

  update public.founder_launch_gates
  set status=case when v_diag=0 then 'verified' else 'blocked' end,
      evidence=case when v_diag=0 then 'No launch diagnostic errors recorded in the last 24 hours.'
                    else concat(v_diag,' launch diagnostic errors recorded in the last 24 hours.') end,
      verified_at=case when v_diag=0 then now() else null end,
      updated_at=now()
  where gate_code='diagnostics_clean';

  -- An approval cannot survive if a prerequisite has since expired or failed.
  update public.founder_launch_gates
  set status='pending',
      evidence='Approval cleared because one or more required launch gates are no longer verified.',
      verified_at=null,
      verified_by=null,
      updated_at=now()
  where gate_code='founder_go_live'
    and status='verified'
    and exists(select 1 from public.founder_launch_gates where required and gate_code<>'founder_go_live' and status<>'verified');

  select count(*),count(*) filter(where status='verified')
  into v_required,v_verified
  from public.founder_launch_gates
  where required;

  return jsonb_build_object(
    'generated_at',now(),
    'required_total',v_required,
    'required_verified',v_verified,
    'required_remaining',v_required-v_verified,
    'ready_for_founder_go_live',(
      not exists(select 1 from public.founder_launch_gates where required and gate_code<>'founder_go_live' and status<>'verified')
    ),
    'fully_launch_ready',(
      not exists(select 1 from public.founder_launch_gates where required and status<>'verified')
    ),
    'billing_integrity',v_billing,
    'gates',coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',g.id,'gate_code',g.gate_code,'category',g.category,'title',g.title,'description',g.description,
        'required',g.required,'severity',g.severity,'status',g.status,'verification_source',g.verification_source,
        'owner_agent_code',g.owner_agent_code,'evidence',g.evidence,
        'founder_approval_required',g.founder_approval_required,'verified_at',g.verified_at,'updated_at',g.updated_at
      ) order by
        case g.status when 'blocked' then 1 when 'pending' then 2 when 'verified' then 3 else 4 end,
        case g.severity when 'critical' then 1 when 'high' then 2 when 'medium' then 3 else 4 end,
        g.category,g.title)
      from public.founder_launch_gates g
    ),'[]'::jsonb)
  );
end $function$;

revoke all on function public.mw_founder_launch_readiness() from public;
grant execute on function public.mw_founder_launch_readiness() to authenticated;
