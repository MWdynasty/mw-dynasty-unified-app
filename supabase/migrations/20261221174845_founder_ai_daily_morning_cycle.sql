-- Founder AI daily morning operating cycle.
-- Runs three bounded safe-work batches every morning: 7:00, 7:10, and 7:20 AM Central Standard Time.
-- During daylight saving time this executes at 8:00, 8:10, and 8:20 AM Central Daylight Time.

select cron.unschedule(jobid)
from cron.job
where jobname='mw-founder-autonomy-hourly';

select cron.schedule(
  'mw-founder-autonomy-daily-morning',
  '0,10,20 13 * * *',
  $job$
    select net.http_post(
      url := 'https://keqgunlfwhjgcsurynef.supabase.co/functions/v1/mw-founder-autonomy-loop',
      headers := jsonb_build_object(
        'Content-Type','application/json',
        'Authorization','Bearer ' || (
          select worker_secret
          from public.founder_ai_autonomy_config
          where singleton=true
        )
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 120000
    );
  $job$
);

update public.founder_ai_autonomy_config
set enabled=true,
    cadence_minutes=1440,
    max_tasks_per_cycle=5,
    daily_task_cap=12,
    updated_at=now()
where singleton=true;
