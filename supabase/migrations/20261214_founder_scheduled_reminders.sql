-- MW Dynasty Founder OS scheduled reminders
-- Persistent monthly reminders are materialized into founder_notifications by pg_cron.

create table if not exists public.founder_scheduled_reminders (
  id uuid primary key default gen_random_uuid(),
  reminder_key text not null unique,
  title text not null,
  detail text not null,
  notification_type text not null default 'scheduled_reminder',
  severity text not null default 'normal' check (severity in ('low','normal','high','urgent')),
  action_view text not null default 'finance',
  vendor text,
  amount_cents integer check (amount_cents is null or amount_cents >= 0),
  currency text not null default 'USD',
  frequency text not null default 'monthly' check (frequency in ('monthly')),
  day_of_month integer not null check (day_of_month between 1 and 28),
  local_time time not null default time '09:00',
  timezone text not null default 'America/Chicago',
  next_due_at timestamptz not null,
  enabled boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.founder_scheduled_reminders enable row level security;
drop policy if exists mw_founder_scheduled_reminders_all on public.founder_scheduled_reminders;
create policy mw_founder_scheduled_reminders_all
  on public.founder_scheduled_reminders
  for all to authenticated
  using (private.mw_is_founder())
  with check (private.mw_is_founder());

create or replace function public.mw_process_founder_scheduled_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_due_at timestamptz;
  v_local timestamp;
  v_next_month timestamp;
  v_days_next integer;
  v_next_local timestamp;
  v_next_at timestamptz;
  v_inserted integer;
  v_total integer := 0;
begin
  for r in
    select * from public.founder_scheduled_reminders
    where enabled = true and next_due_at <= now()
    order by next_due_at
    for update skip locked
  loop
    v_due_at := r.next_due_at;
    insert into public.founder_notifications(
      fingerprint, notification_type, severity, title, detail,
      entity_type, entity_id, action_view, metadata, status
    ) values (
      'scheduled_reminder:' || r.id::text || ':' || to_char(v_due_at at time zone 'UTC','YYYYMMDDHH24MISS'),
      r.notification_type, r.severity, r.title, r.detail,
      'scheduled_reminder', r.id::text, r.action_view,
      coalesce(r.metadata,'{}'::jsonb) || jsonb_build_object(
        'reminder_key',r.reminder_key,
        'vendor',r.vendor,
        'amount_cents',r.amount_cents,
        'currency',r.currency,
        'due_at',v_due_at,
        'due_date_local',to_char(v_due_at at time zone r.timezone,'YYYY-MM-DD'),
        'timezone',r.timezone
      ),
      'unread'
    )
    on conflict (fingerprint) do nothing;
    get diagnostics v_inserted = row_count;
    v_total := v_total + v_inserted;

    v_local := v_due_at at time zone r.timezone;
    v_next_month := date_trunc('month',v_local) + interval '1 month';
    v_days_next := extract(day from (v_next_month + interval '1 month - 1 day'))::integer;
    v_next_local := v_next_month
      + make_interval(days => least(r.day_of_month,v_days_next)-1)
      + (r.local_time - time '00:00');
    v_next_at := v_next_local at time zone r.timezone;
    update public.founder_scheduled_reminders
      set next_due_at=v_next_at, updated_at=now()
      where id=r.id;
  end loop;
  return v_total;
end;
$$;

revoke all on function public.mw_process_founder_scheduled_reminders() from public;
grant execute on function public.mw_process_founder_scheduled_reminders() to service_role;

insert into public.founder_scheduled_reminders(
  reminder_key,title,detail,notification_type,severity,action_view,vendor,
  amount_cents,currency,frequency,day_of_month,local_time,timezone,next_due_at,enabled,metadata
) values (
  'openai_chatgpt_monthly_invoice',
  'Review ChatGPT invoice',
  'Review the OpenAI / ChatGPT invoice ($21.60) and confirm the monthly payment. The last Stripe invoice was paid on December 14, 2026.',
  'scheduled_reminder','normal','finance','OpenAI',2160,'USD','monthly',14,
  time '09:00','America/Chicago',
  timestamp '2027-01-14 09:00:00' at time zone 'America/Chicago',
  true,
  jsonb_build_object('product','ChatGPT','billing_day',14,'source_invoice','MBLR6VX0-0005')
)
on conflict (reminder_key) do update set
  title=excluded.title,
  detail=excluded.detail,
  notification_type=excluded.notification_type,
  severity=excluded.severity,
  action_view=excluded.action_view,
  vendor=excluded.vendor,
  amount_cents=excluded.amount_cents,
  currency=excluded.currency,
  frequency=excluded.frequency,
  day_of_month=excluded.day_of_month,
  local_time=excluded.local_time,
  timezone=excluded.timezone,
  next_due_at=excluded.next_due_at,
  enabled=true,
  metadata=excluded.metadata,
  updated_at=now();

do $$
declare j record;
begin
  for j in select jobid from cron.job where jobname='mw-founder-scheduled-reminders'
  loop
    perform cron.unschedule(j.jobid);
  end loop;
  perform cron.schedule(
    'mw-founder-scheduled-reminders',
    '0 * * * *',
    'select public.mw_process_founder_scheduled_reminders();'
  );
end $$;
