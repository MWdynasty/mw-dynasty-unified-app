-- Founder OS prospect research queue.
-- Prospects are private, founder-reviewed candidates and never trigger automatic outreach.
create table if not exists public.founder_prospect_candidates (
  id uuid primary key default gen_random_uuid(),
  name text,
  organization text,
  role text,
  lead_type text not null default 'coach'
    check (lead_type in ('coach','school','club','facility','partner','other')),
  public_email text,
  website_url text,
  source_url text not null,
  region text,
  fit_summary text not null,
  qualification_score integer not null default 0
    check (qualification_score between 0 and 100),
  research_query text not null,
  evidence jsonb not null default '[]'::jsonb,
  status text not null default 'research'
    check (status in ('research','approved_to_crm','rejected')),
  assigned_agent_code text references public.founder_ai_agents(code) on update cascade,
  created_by uuid default auth.uid(),
  approved_by uuid,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists founder_prospect_candidates_status_created_idx
  on public.founder_prospect_candidates(status, created_at desc);
create index if not exists founder_prospect_candidates_score_idx
  on public.founder_prospect_candidates(qualification_score desc, created_at desc);

alter table public.founder_prospect_candidates enable row level security;
revoke all on table public.founder_prospect_candidates from public, anon, authenticated;
grant select, insert, update on table public.founder_prospect_candidates to authenticated;

drop policy if exists mw_founder_select_prospect_candidates on public.founder_prospect_candidates;
create policy mw_founder_select_prospect_candidates
  on public.founder_prospect_candidates for select to authenticated
  using (private.mw_is_founder());

drop policy if exists mw_founder_insert_prospect_candidates on public.founder_prospect_candidates;
create policy mw_founder_insert_prospect_candidates
  on public.founder_prospect_candidates for insert to authenticated
  with check (private.mw_is_founder());

drop policy if exists mw_founder_update_prospect_candidates on public.founder_prospect_candidates;
create policy mw_founder_update_prospect_candidates
  on public.founder_prospect_candidates for update to authenticated
  using (private.mw_is_founder())
  with check (private.mw_is_founder());