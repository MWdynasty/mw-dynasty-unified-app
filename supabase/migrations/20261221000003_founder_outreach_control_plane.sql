-- Founder OS outbound email control plane. No provider credentials or send capability live here.
create table if not exists public.founder_outreach_messages (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.founder_crm_leads(id) on delete set null,
  channel text not null default 'email' check (channel in ('email')),
  to_email text not null check (position('@' in to_email) > 1),
  subject text not null check (length(subject) between 1 and 2000),
  body_text text not null check (length(body_text) between 1 and 20000),
  status text not null default 'draft' check (status in ('draft','pending_approval','approved','rejected','sent','failed','cancelled')),
  assigned_agent_code text references public.founder_ai_agents(code) on update cascade,
  created_by uuid default auth.uid(),
  approved_by uuid,
  approved_at timestamptz,
  sent_at timestamptz,
  provider_message_id text,
  failure_reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists founder_outreach_messages_status_idx
  on public.founder_outreach_messages(status, updated_at desc);
create index if not exists founder_outreach_messages_lead_idx
  on public.founder_outreach_messages(lead_id, created_at desc);

alter table public.founder_outreach_messages enable row level security;
revoke all on table public.founder_outreach_messages from public, anon, authenticated;
grant select, insert, update on table public.founder_outreach_messages to authenticated;

drop policy if exists mw_founder_select_outreach_messages on public.founder_outreach_messages;
create policy mw_founder_select_outreach_messages
  on public.founder_outreach_messages for select to authenticated
  using (private.mw_is_founder());

drop policy if exists mw_founder_insert_outreach_messages on public.founder_outreach_messages;
create policy mw_founder_insert_outreach_messages
  on public.founder_outreach_messages for insert to authenticated
  with check (private.mw_is_founder());

drop policy if exists mw_founder_update_outreach_messages on public.founder_outreach_messages;
create policy mw_founder_update_outreach_messages
  on public.founder_outreach_messages for update to authenticated
  using (private.mw_is_founder())
  with check (private.mw_is_founder());
