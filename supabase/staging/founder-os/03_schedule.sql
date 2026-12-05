-- MW Dynasty Phase 1 Staging only. Initial provisioning on a staging database.
select cron.schedule('mw-founder-staging-hourly','0 * * * *',$job$select net.http_post(url:='https://uuggbmccnyswiwkjgydo.supabase.co/functions/v1/mw-founder-autonomy-loop',headers:=jsonb_build_object('content-type','application/json','authorization','Bearer '||worker_secret),body:='{}'::jsonb,timeout_milliseconds:=90000) from public.founder_ai_autonomy_config where singleton and enabled$job$);
grant select,insert,update,delete on public.founder_financial_sources,public.founder_website_projects to service_role;
