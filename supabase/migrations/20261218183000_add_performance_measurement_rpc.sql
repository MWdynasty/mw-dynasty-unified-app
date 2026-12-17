-- Record a measurement and classify it against the registered SLO thresholds.
create or replace function public.mw_record_performance_measurement(
  p_metric_key text,
  p_value numeric,
  p_evidence jsonb default '{}'::jsonb
) returns public.performance_slo_registry
language plpgsql
security definer
set search_path=public
as $$
declare r public.performance_slo_registry;
begin
  if p_metric_key is null or p_value is null then raise exception 'metric and value required'; end if;
  update public.performance_slo_registry s
  set last_value=p_value,
      last_measured_at=now(),
      status=case when s.direction='lower_is_better' then
        case when p_value<=s.target_value then 'healthy' when p_value<=s.warning_value then 'warning' else 'failing' end
      else
        case when p_value>=s.target_value then 'healthy' when p_value>=s.warning_value then 'warning' else 'failing' end
      end,
      evidence=coalesce(s.evidence,'{}'::jsonb)||coalesce(p_evidence,'{}'::jsonb),
      updated_at=now()
  where s.metric_key=p_metric_key and s.enabled
  returning s.* into r;
  if not found then raise exception 'unknown performance metric'; end if;
  return r;
end;
$$;
revoke all on function public.mw_record_performance_measurement(text,numeric,jsonb) from public,anon,authenticated;
grant execute on function public.mw_record_performance_measurement(text,numeric,jsonb) to service_role;
