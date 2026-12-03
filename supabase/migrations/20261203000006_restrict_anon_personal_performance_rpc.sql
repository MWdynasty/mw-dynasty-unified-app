-- Personal Performance activation is an authenticated athlete action. The
-- function also validates auth.uid(), but anonymous callers should not be able
-- to invoke this SECURITY DEFINER RPC at all.
do $migration$
begin
  if to_regprocedure('public.mw_activate_personal_performance_41(date)') is not null then
    execute 'revoke execute on function public.mw_activate_personal_performance_41(date) from public';
    execute 'revoke execute on function public.mw_activate_personal_performance_41(date) from anon';
    execute 'grant execute on function public.mw_activate_personal_performance_41(date) to authenticated';
  end if;
end
$migration$;
