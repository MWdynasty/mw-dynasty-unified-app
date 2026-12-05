-- MW Dynasty Phase 1 Staging only. Initial provisioning on a staging database.
create table public.audit_log (
id bigint generated always as identity not null,
actor_user_id uuid,
actor_role mw_app_role,
action text not null,
target_type text not null,
target_id text,
old_value jsonb,
new_value jsonb,
reason text,
request_id text,
created_at timestamp with time zone default now() not null
);
alter table public.audit_log enable row level security;
revoke all on public.audit_log from public, anon, authenticated, service_role;
create table public.founder_ai_agents (
id uuid default gen_random_uuid() not null,
code text not null,
name text not null,
title text not null,
department text not null,
manager_code text,
org_level text default 'specialist'::text not null,
mission text not null,
responsibilities jsonb default '[]'::jsonb not null,
kpis jsonb default '[]'::jsonb not null,
authority_level text default 'analyze'::text not null,
allowed_tools jsonb default '[]'::jsonb not null,
status text default 'active'::text not null,
sort_order integer default 100 not null,
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null,
daily_duties jsonb default '[]'::jsonb not null,
weekly_duties jsonb default '[]'::jsonb not null,
monthly_duties jsonb default '[]'::jsonb not null,
data_domains jsonb default '[]'::jsonb not null,
escalation_rules jsonb default '[]'::jsonb not null,
oversight_mode text default 'founder_approval'::text not null
);
alter table public.founder_ai_agents enable row level security;
revoke all on public.founder_ai_agents from public, anon, authenticated, service_role;
create table public.founder_ai_authority_rules (
code text not null,
label text not null,
authority_class text not null,
description text not null,
examples jsonb default '[]'::jsonb not null,
active boolean default true not null,
updated_at timestamp with time zone default now() not null
);
alter table public.founder_ai_authority_rules enable row level security;
revoke all on public.founder_ai_authority_rules from public, anon, authenticated, service_role;
create table public.founder_ai_authorizations (
id uuid default gen_random_uuid() not null,
project_id uuid,
presentation_id uuid,
authorization_type text not null,
scope jsonb default '{}'::jsonb not null,
status text default 'active'::text not null,
approved_by uuid,
approved_at timestamp with time zone default now() not null,
expires_at timestamp with time zone,
created_at timestamp with time zone default now() not null
);
alter table public.founder_ai_authorizations enable row level security;
revoke all on public.founder_ai_authorizations from public, anon, authenticated, service_role;
create table public.founder_ai_autonomy_config (
singleton boolean default true not null,
enabled boolean default true not null,
cadence_minutes integer default 60 not null,
max_tasks_per_cycle integer default 2 not null,
daily_task_cap integer default 12 not null,
safe_mode text default 'analysis_drafting_only'::text not null,
worker_secret text not null,
worker_secret_sha256 text not null,
last_cycle_at timestamp with time zone,
consecutive_failures integer default 0 not null,
paused_reason text,
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null
);
alter table public.founder_ai_autonomy_config enable row level security;
revoke all on public.founder_ai_autonomy_config from public, anon, authenticated, service_role;
create table public.founder_ai_autonomy_cycles (
id uuid default extensions.gen_random_uuid() not null,
status text default 'running'::text not null,
claimed_count integer default 0 not null,
completed_count integer default 0 not null,
failed_count integer default 0 not null,
note text,
metadata jsonb default '{}'::jsonb not null,
started_at timestamp with time zone default now() not null,
completed_at timestamp with time zone,
blocked_count integer default 0 not null,
approval_count integer default 0 not null
);
alter table public.founder_ai_autonomy_cycles enable row level security;
revoke all on public.founder_ai_autonomy_cycles from public, anon, authenticated, service_role;
create table public.founder_ai_collaboration_projects (
id uuid default gen_random_uuid() not null,
title text not null,
department text,
lead_agent_code text,
status text default 'active'::text not null,
authority_class text default 'controlled'::text not null,
problem_statement text,
proposed_outcome text,
founder_decision_needed text,
execution_scope jsonb default '{}'::jsonb not null,
created_by_agent_code text,
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null,
completed_at timestamp with time zone
);
alter table public.founder_ai_collaboration_projects enable row level security;
revoke all on public.founder_ai_collaboration_projects from public, anon, authenticated, service_role;
create table public.founder_ai_execution_jobs (
id uuid default extensions.gen_random_uuid() not null,
task_id uuid not null,
branch_name text default 'ai-execution/stage2'::text not null,
execution_scope text default 'frontend_app'::text not null,
status text default 'claimed'::text not null,
commit_sha text,
preview_url text,
changed_files jsonb default '[]'::jsonb not null,
test_summary text,
qa_summary text,
security_summary text,
error_text text,
evidence jsonb default '{}'::jsonb not null,
claimed_at timestamp with time zone default now() not null,
completed_at timestamp with time zone,
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null
);
alter table public.founder_ai_execution_jobs enable row level security;
revoke all on public.founder_ai_execution_jobs from public, anon, authenticated, service_role;
create table public.founder_ai_objectives (
id uuid default gen_random_uuid() not null,
title text not null,
description text,
priority text default 'normal'::text not null,
status text default 'active'::text not null,
owner_agent_code text,
target_date date,
success_definition text,
source text default 'founder'::text not null,
created_by uuid default auth.uid(),
completed_at timestamp with time zone,
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null
);
alter table public.founder_ai_objectives enable row level security;
revoke all on public.founder_ai_objectives from public, anon, authenticated, service_role;
create table public.founder_ai_presentations (
id uuid default gen_random_uuid() not null,
project_id uuid,
presenting_agent_code text,
title text not null,
presentation_type text default 'proposal'::text not null,
status text default 'draft'::text not null,
executive_summary text,
decision_requested text,
risk_summary text,
visual_manifest jsonb default '[]'::jsonb not null,
data_snapshot jsonb default '{}'::jsonb not null,
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null,
decided_at timestamp with time zone
);
alter table public.founder_ai_presentations enable row level security;
revoke all on public.founder_ai_presentations from public, anon, authenticated, service_role;
create table public.founder_ai_project_members (
project_id uuid not null,
agent_code text not null,
responsibility text,
joined_at timestamp with time zone default now() not null
);
alter table public.founder_ai_project_members enable row level security;
revoke all on public.founder_ai_project_members from public, anon, authenticated, service_role;
create table public.founder_ai_runs (
id uuid default gen_random_uuid() not null,
task_id uuid,
agent_code text,
run_type text default 'analysis'::text not null,
status text default 'completed'::text not null,
model text,
output_summary text,
metadata jsonb default '{}'::jsonb not null,
created_by uuid default auth.uid(),
created_at timestamp with time zone default now() not null
);
alter table public.founder_ai_runs enable row level security;
revoke all on public.founder_ai_runs from public, anon, authenticated, service_role;
create table public.founder_ai_tasks (
id uuid default gen_random_uuid() not null,
agent_code text,
title text not null,
description text,
department text,
priority text default 'normal'::text not null,
status text default 'queued'::text not null,
source text default 'founder'::text not null,
requires_approval boolean default false not null,
approval_status text,
output_summary text,
metadata jsonb default '{}'::jsonb not null,
created_by uuid default auth.uid(),
due_at timestamp with time zone,
completed_at timestamp with time zone,
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null,
objective_id uuid,
parent_task_id uuid,
sequence_no integer,
depends_on jsonb default '[]'::jsonb not null,
source_key text
);
alter table public.founder_ai_tasks enable row level security;
revoke all on public.founder_ai_tasks from public, anon, authenticated, service_role;
create table public.founder_ai_work_events (
id uuid default gen_random_uuid() not null,
project_id uuid not null,
agent_code text,
event_type text not null,
summary text not null,
evidence jsonb default '{}'::jsonb not null,
created_at timestamp with time zone default now() not null
);
alter table public.founder_ai_work_events enable row level security;
revoke all on public.founder_ai_work_events from public, anon, authenticated, service_role;
create table public.founder_approvals (
id uuid default gen_random_uuid() not null,
category text not null,
title text not null,
description text,
requested_action jsonb default '{}'::jsonb not null,
risk_level text default 'medium'::text not null,
status text default 'pending'::text not null,
requested_by_agent_code text,
reviewed_by uuid,
review_note text,
reviewed_at timestamp with time zone,
executed_at timestamp with time zone,
created_at timestamp with time zone default now() not null,
task_id uuid,
objective_id uuid
);
alter table public.founder_approvals enable row level security;
revoke all on public.founder_approvals from public, anon, authenticated, service_role;
create table public.founder_cost_entries (
id uuid default gen_random_uuid() not null,
vendor text,
category text not null,
description text,
amount_cents integer default 0 not null,
cadence text default 'monthly'::text not null,
status text default 'active'::text not null,
incurred_on date,
source text default 'manual'::text not null,
metadata jsonb default '{}'::jsonb not null,
created_by uuid default auth.uid(),
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null
);
alter table public.founder_cost_entries enable row level security;
revoke all on public.founder_cost_entries from public, anon, authenticated, service_role;
create table public.founder_crm_leads (
id uuid default gen_random_uuid() not null,
name text,
organization text,
contact_email text,
lead_type text default 'coach'::text not null,
stage text default 'new'::text not null,
source text,
assigned_agent_code text,
estimated_monthly_value_cents integer default 0 not null,
next_action text,
notes text,
created_by uuid default auth.uid(),
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null
);
alter table public.founder_crm_leads enable row level security;
revoke all on public.founder_crm_leads from public, anon, authenticated, service_role;
create table public.founder_department_briefs (
id uuid default gen_random_uuid() not null,
department text not null,
lead_agent_code text,
brief_type text default 'department'::text not null,
status text default 'completed'::text not null,
model text,
summary text not null,
metrics jsonb default '{}'::jsonb not null,
created_by uuid default auth.uid(),
created_at timestamp with time zone default now() not null
);
alter table public.founder_department_briefs enable row level security;
revoke all on public.founder_department_briefs from public, anon, authenticated, service_role;
create table public.founder_financial_sources (
id uuid default gen_random_uuid() not null,
source_code text not null,
source_name text not null,
source_type text not null,
category text not null,
connection_status text default 'needs_connection'::text not null,
tracking_mode text default 'manual'::text not null,
critical boolean default false not null,
notes text,
metadata jsonb default '{}'::jsonb not null,
last_synced_at timestamp with time zone,
created_by uuid default auth.uid(),
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null
);
alter table public.founder_financial_sources enable row level security;
revoke all on public.founder_financial_sources from public, anon, authenticated, service_role;
create table public.founder_knowledge_proposals (
id uuid default gen_random_uuid() not null,
title text not null,
principle_text text not null,
structured_rule jsonb default '{}'::jsonb not null,
affected_areas jsonb default '[]'::jsonb not null,
conflict_notes text,
status text default 'draft'::text not null,
version integer default 1 not null,
created_by uuid default auth.uid(),
reviewed_by uuid,
reviewed_at timestamp with time zone,
published_at timestamp with time zone,
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null
);
alter table public.founder_knowledge_proposals enable row level security;
revoke all on public.founder_knowledge_proposals from public, anon, authenticated, service_role;
create table public.founder_kpi_snapshots (
snapshot_date date default CURRENT_DATE not null,
estimated_mrr_cents integer default 0 not null,
recurring_cost_cents integer default 0 not null,
operating_contribution_cents integer default 0 not null,
athletes_active integer default 0 not null,
coaches_active integer default 0 not null,
accounts_total integer default 0 not null,
sponsored_seats_active integer default 0 not null,
open_support integer default 0 not null,
website_sessions_30d integer default 0 not null,
website_signup_starts_30d integer default 0 not null,
website_checkout_starts_30d integer default 0 not null,
diagnostic_errors_24h integer default 0 not null,
metrics jsonb default '{}'::jsonb not null,
captured_by uuid default auth.uid(),
captured_at timestamp with time zone default now() not null
);
alter table public.founder_kpi_snapshots enable row level security;
revoke all on public.founder_kpi_snapshots from public, anon, authenticated, service_role;
create table public.founder_launch_gates (
id uuid default gen_random_uuid() not null,
gate_code text not null,
category text not null,
title text not null,
description text,
required boolean default true not null,
severity text default 'high'::text not null,
status text default 'pending'::text not null,
verification_source text default 'manual'::text not null,
owner_agent_code text,
evidence text,
founder_approval_required boolean default false not null,
verified_by uuid,
verified_at timestamp with time zone,
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null
);
alter table public.founder_launch_gates enable row level security;
revoke all on public.founder_launch_gates from public, anon, authenticated, service_role;
create table public.founder_marketing_campaigns (
id uuid default gen_random_uuid() not null,
name text not null,
channel text not null,
status text default 'draft'::text not null,
audience text,
objective text,
budget_cents integer default 0 not null,
spend_cents integer default 0 not null,
leads integer default 0 not null,
conversions integer default 0 not null,
starts_at timestamp with time zone,
ends_at timestamp with time zone,
metadata jsonb default '{}'::jsonb not null,
created_by uuid default auth.uid(),
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null
);
alter table public.founder_marketing_campaigns enable row level security;
revoke all on public.founder_marketing_campaigns from public, anon, authenticated, service_role;
create table public.founder_notifications (
id uuid default gen_random_uuid() not null,
fingerprint text not null,
notification_type text not null,
severity text default 'normal'::text not null,
title text not null,
detail text,
entity_type text,
entity_id text,
action_view text,
status text default 'unread'::text not null,
metadata jsonb default '{}'::jsonb not null,
read_at timestamp with time zone,
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null
);
alter table public.founder_notifications enable row level security;
revoke all on public.founder_notifications from public, anon, authenticated, service_role;
create table public.founder_partnership_opportunities (
id uuid default gen_random_uuid() not null,
organization_name text not null,
opportunity_type text default 'school'::text not null,
stage text default 'research'::text not null,
contact_name text,
contact_email text,
estimated_coaches integer default 0 not null,
estimated_athletes integer default 0 not null,
estimated_monthly_value_cents integer default 0 not null,
assigned_agent_code text,
next_action text,
notes text,
linked_organization_id uuid,
created_by uuid default auth.uid(),
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null
);
alter table public.founder_partnership_opportunities enable row level security;
revoke all on public.founder_partnership_opportunities from public, anon, authenticated, service_role;
create table public.founder_partnership_proposals (
id uuid default gen_random_uuid() not null,
opportunity_id uuid not null,
title text not null,
scope_summary text,
pricing_notes text,
terms_notes text,
draft_content text,
status text default 'draft'::text not null,
requires_founder boolean default true not null,
approved_by uuid,
approved_at timestamp with time zone,
sent_at timestamp with time zone,
created_by uuid default auth.uid(),
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null
);
alter table public.founder_partnership_proposals enable row level security;
revoke all on public.founder_partnership_proposals from public, anon, authenticated, service_role;
create table public.founder_people_roles (
id uuid default gen_random_uuid() not null,
title text not null,
department text not null,
role_type text default 'future_hire'::text not null,
status text default 'planned'::text not null,
reports_to text,
mission text,
responsibilities jsonb default '[]'::jsonb not null,
scorecard jsonb default '[]'::jsonb not null,
priority text default 'normal'::text not null,
created_by uuid default auth.uid(),
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null
);
alter table public.founder_people_roles enable row level security;
revoke all on public.founder_people_roles from public, anon, authenticated, service_role;
create table public.founder_program_releases (
id uuid default gen_random_uuid() not null,
program_code text not null,
display_name text not null,
component text not null,
program_version text not null,
status text default 'review'::text not null,
notes text,
source_reference text,
created_by uuid default auth.uid(),
approved_by uuid,
approved_at timestamp with time zone,
published_at timestamp with time zone,
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null
);
alter table public.founder_program_releases enable row level security;
revoke all on public.founder_program_releases from public, anon, authenticated, service_role;
create table public.founder_risk_register (
id uuid default gen_random_uuid() not null,
category text not null,
title text not null,
description text,
severity text default 'medium'::text not null,
likelihood text default 'possible'::text not null,
status text default 'open'::text not null,
owner_agent_code text,
mitigation text,
due_at timestamp with time zone,
created_by uuid default auth.uid(),
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null
);
alter table public.founder_risk_register enable row level security;
revoke all on public.founder_risk_register from public, anon, authenticated, service_role;
create table public.founder_skool_posts (
id uuid default gen_random_uuid() not null,
scheduled_for date not null,
title text not null,
body text not null,
category text default 'Community'::text not null,
post_type text default 'discussion'::text not null,
audience text default 'athletes_and_coaches'::text not null,
objective text,
cta text,
asset_brief text,
status text default 'draft'::text not null,
source text default 'ai'::text not null,
ai_agent_code text,
approved_by uuid,
approved_at timestamp with time zone,
posted_at timestamp with time zone,
generation_metadata jsonb default '{}'::jsonb not null,
created_by uuid default auth.uid(),
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null
);
alter table public.founder_skool_posts enable row level security;
revoke all on public.founder_skool_posts from public, anon, authenticated, service_role;
create table public.founder_sops (
id uuid default gen_random_uuid() not null,
title text not null,
department text not null,
status text default 'draft'::text not null,
version integer default 1 not null,
purpose text,
procedure text,
owner_agent_code text,
approved_by uuid,
approved_at timestamp with time zone,
created_by uuid default auth.uid(),
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null,
source_ai_task_id uuid
);
alter table public.founder_sops enable row level security;
revoke all on public.founder_sops from public, anon, authenticated, service_role;
create table public.founder_support_triage (
id uuid default gen_random_uuid() not null,
request_source text not null,
request_id uuid not null,
priority text default 'normal'::text not null,
triage_status text default 'new'::text not null,
owner_agent_code text,
issue_summary text,
suggested_next_action text,
response_draft text,
requires_founder boolean default false not null,
risk_flags jsonb default '[]'::jsonb not null,
last_triaged_at timestamp with time zone,
created_by uuid default auth.uid(),
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null
);
alter table public.founder_support_triage enable row level security;
revoke all on public.founder_support_triage from public, anon, authenticated, service_role;
create table public.founder_web_events (
id bigint generated by default as identity not null,
session_key text not null,
user_id uuid,
event_type text not null,
page_path text not null,
audience text,
source text,
campaign text,
referrer_host text,
device_class text,
metadata jsonb default '{}'::jsonb not null,
created_at timestamp with time zone default now() not null
);
alter table public.founder_web_events enable row level security;
revoke all on public.founder_web_events from public, anon, authenticated, service_role;
create table public.founder_website_projects (
id uuid default gen_random_uuid() not null,
title text not null,
request_text text not null,
target_scope text default 'public website'::text not null,
source_system text default 'auto'::text not null,
source_reference text,
status text default 'requested'::text not null,
proposal_summary text,
proposed_changes jsonb default '[]'::jsonb not null,
acceptance_criteria jsonb default '[]'::jsonb not null,
design_notes text,
build_notes text,
preview_url text,
preview_commit_sha text,
production_commit_sha text,
production_url text,
requires_founder_publish_approval boolean default true not null,
created_by uuid default auth.uid(),
approved_build_by uuid,
approved_build_at timestamp with time zone,
approved_publish_by uuid,
approved_publish_at timestamp with time zone,
published_at timestamp with time zone,
last_error text,
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null
);
alter table public.founder_website_projects enable row level security;
revoke all on public.founder_website_projects from public, anon, authenticated, service_role;
create table public.organizations (
id uuid default gen_random_uuid() not null,
name text not null,
owner_user_id uuid not null,
created_at timestamp with time zone default now() not null,
updated_at timestamp with time zone default now() not null
);
alter table public.organizations enable row level security;
revoke all on public.organizations from public, anon, authenticated, service_role;
alter table public.audit_log add constraint audit_log_pkey PRIMARY KEY (id);
alter table public.founder_ai_agents add constraint founder_ai_agents_authority_level_check CHECK ((authority_level = ANY (ARRAY['analyze'::text, 'draft'::text, 'execute_low_risk'::text])));
alter table public.founder_ai_agents add constraint founder_ai_agents_code_key UNIQUE (code);
alter table public.founder_ai_agents add constraint founder_ai_agents_oversight_mode_check CHECK ((oversight_mode = ANY (ARRAY['ai_autonomous'::text, 'founder_approval'::text, 'human_specialist_required'::text])));
alter table public.founder_ai_agents add constraint founder_ai_agents_pkey PRIMARY KEY (id);
alter table public.founder_ai_agents add constraint founder_ai_agents_status_check CHECK ((status = ANY (ARRAY['active'::text, 'paused'::text, 'retired'::text])));
alter table public.founder_ai_authority_rules add constraint founder_ai_authority_rules_authority_class_check CHECK ((authority_class = ANY (ARRAY['autonomous'::text, 'controlled'::text, 'founder_required'::text, 'specialist_required'::text])));
alter table public.founder_ai_authority_rules add constraint founder_ai_authority_rules_pkey PRIMARY KEY (code);
alter table public.founder_ai_authorizations add constraint founder_ai_authorizations_authorization_type_check CHECK ((authorization_type = ANY (ARRAY['autonomous_maintenance'::text, 'approved_execution'::text, 'approved_build'::text, 'approved_publish'::text, 'emergency_containment'::text, 'founder_exception'::text])));
alter table public.founder_ai_authorizations add constraint founder_ai_authorizations_pkey PRIMARY KEY (id);
alter table public.founder_ai_authorizations add constraint founder_ai_authorizations_status_check CHECK ((status = ANY (ARRAY['active'::text, 'consumed'::text, 'revoked'::text, 'expired'::text])));
alter table public.founder_ai_autonomy_config add constraint founder_ai_autonomy_config_cadence_minutes_check CHECK (((cadence_minutes >= 15) AND (cadence_minutes <= 1440)));
alter table public.founder_ai_autonomy_config add constraint founder_ai_autonomy_config_daily_task_cap_check CHECK (((daily_task_cap >= 1) AND (daily_task_cap <= 100)));
alter table public.founder_ai_autonomy_config add constraint founder_ai_autonomy_config_max_tasks_per_cycle_check CHECK (((max_tasks_per_cycle >= 1) AND (max_tasks_per_cycle <= 5)));
alter table public.founder_ai_autonomy_config add constraint founder_ai_autonomy_config_pkey PRIMARY KEY (singleton);
alter table public.founder_ai_autonomy_config add constraint founder_ai_autonomy_config_safe_mode_check CHECK ((safe_mode = 'analysis_drafting_only'::text));
alter table public.founder_ai_autonomy_config add constraint founder_ai_autonomy_config_singleton_check CHECK (singleton);
alter table public.founder_ai_autonomy_cycles add constraint founder_ai_autonomy_cycles_pkey PRIMARY KEY (id);
alter table public.founder_ai_autonomy_cycles add constraint founder_ai_autonomy_cycles_status_check CHECK ((status = ANY (ARRAY['running'::text, 'completed'::text, 'partial'::text, 'failed'::text, 'skipped'::text])));
alter table public.founder_ai_collaboration_projects add constraint founder_ai_collaboration_projects_authority_class_check CHECK ((authority_class = ANY (ARRAY['autonomous'::text, 'controlled'::text, 'founder_required'::text, 'specialist_required'::text])));
alter table public.founder_ai_collaboration_projects add constraint founder_ai_collaboration_projects_pkey PRIMARY KEY (id);
alter table public.founder_ai_collaboration_projects add constraint founder_ai_collaboration_projects_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'active'::text, 'investigating'::text, 'building'::text, 'testing'::text, 'waiting_founder'::text, 'completed'::text, 'blocked'::text, 'cancelled'::text])));
alter table public.founder_ai_execution_jobs add constraint founder_ai_execution_jobs_pkey PRIMARY KEY (id);
alter table public.founder_ai_execution_jobs add constraint founder_ai_execution_jobs_status_check CHECK ((status = ANY (ARRAY['claimed'::text, 'patch_ready'::text, 'committed'::text, 'testing'::text, 'preview_ready'::text, 'qa_passed'::text, 'blocked'::text, 'failed'::text, 'cancelled'::text])));
alter table public.founder_ai_objectives add constraint founder_ai_objectives_pkey PRIMARY KEY (id);
alter table public.founder_ai_objectives add constraint founder_ai_objectives_priority_check CHECK ((priority = ANY (ARRAY['low'::text, 'normal'::text, 'high'::text, 'urgent'::text])));
alter table public.founder_ai_objectives add constraint founder_ai_objectives_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'active'::text, 'paused'::text, 'completed'::text, 'cancelled'::text])));
alter table public.founder_ai_presentations add constraint founder_ai_presentations_pkey PRIMARY KEY (id);
alter table public.founder_ai_presentations add constraint founder_ai_presentations_presentation_type_check CHECK ((presentation_type = ANY (ARRAY['proposal'::text, 'problem'::text, 'incident_report'::text, 'executive_brief'::text, 'design_review'::text, 'financial_review'::text, 'marketing_review'::text, 'product_review'::text, 'completion_report'::text])));
alter table public.founder_ai_presentations add constraint founder_ai_presentations_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'lead_review'::text, 'ready_for_founder'::text, 'founder_reviewing'::text, 'approved'::text, 'changes_requested'::text, 'rejected'::text, 'archived'::text])));
alter table public.founder_ai_project_members add constraint founder_ai_project_members_pkey PRIMARY KEY (project_id, agent_code);
alter table public.founder_ai_runs add constraint founder_ai_runs_pkey PRIMARY KEY (id);
alter table public.founder_ai_runs add constraint founder_ai_runs_run_type_check CHECK ((run_type = ANY (ARRAY['analysis'::text, 'draft'::text, 'briefing'::text, 'planning'::text])));
alter table public.founder_ai_runs add constraint founder_ai_runs_status_check CHECK ((status = ANY (ARRAY['completed'::text, 'failed'::text])));
alter table public.founder_ai_tasks add constraint founder_ai_tasks_approval_status_check CHECK (((approval_status IS NULL) OR (approval_status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text]))));
alter table public.founder_ai_tasks add constraint founder_ai_tasks_pkey PRIMARY KEY (id);
alter table public.founder_ai_tasks add constraint founder_ai_tasks_priority_check CHECK ((priority = ANY (ARRAY['low'::text, 'normal'::text, 'high'::text, 'urgent'::text])));
alter table public.founder_ai_tasks add constraint founder_ai_tasks_status_check CHECK ((status = ANY (ARRAY['queued'::text, 'in_progress'::text, 'waiting_approval'::text, 'completed'::text, 'blocked'::text, 'cancelled'::text])));
alter table public.founder_ai_work_events add constraint founder_ai_work_events_event_type_check CHECK ((event_type = ANY (ARRAY['finding'::text, 'handoff'::text, 'analysis'::text, 'proposal'::text, 'implementation'::text, 'test'::text, 'security_review'::text, 'qa_review'::text, 'incident'::text, 'repair'::text, 'verification'::text, 'escalation'::text, 'founder_decision'::text, 'note'::text])));
alter table public.founder_ai_work_events add constraint founder_ai_work_events_pkey PRIMARY KEY (id);
alter table public.founder_approvals add constraint founder_approvals_pkey PRIMARY KEY (id);
alter table public.founder_approvals add constraint founder_approvals_risk_level_check CHECK ((risk_level = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text, 'critical'::text])));
alter table public.founder_approvals add constraint founder_approvals_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'executed'::text, 'cancelled'::text])));
alter table public.founder_cost_entries add constraint founder_cost_entries_amount_cents_check CHECK ((amount_cents >= 0));
alter table public.founder_cost_entries add constraint founder_cost_entries_cadence_check CHECK ((cadence = ANY (ARRAY['monthly'::text, 'annual'::text, 'one_time'::text, 'usage'::text])));
alter table public.founder_cost_entries add constraint founder_cost_entries_pkey PRIMARY KEY (id);
alter table public.founder_cost_entries add constraint founder_cost_entries_status_check CHECK ((status = ANY (ARRAY['active'::text, 'inactive'::text, 'planned'::text])));
alter table public.founder_crm_leads add constraint founder_crm_leads_estimated_monthly_value_cents_check CHECK ((estimated_monthly_value_cents >= 0));
alter table public.founder_crm_leads add constraint founder_crm_leads_lead_type_check CHECK ((lead_type = ANY (ARRAY['coach'::text, 'school'::text, 'club'::text, 'partner'::text, 'other'::text])));
alter table public.founder_crm_leads add constraint founder_crm_leads_pkey PRIMARY KEY (id);
alter table public.founder_crm_leads add constraint founder_crm_leads_stage_check CHECK ((stage = ANY (ARRAY['new'::text, 'qualified'::text, 'contacted'::text, 'meeting'::text, 'proposal'::text, 'negotiation'::text, 'won'::text, 'lost'::text])));
alter table public.founder_department_briefs add constraint founder_department_briefs_brief_type_check CHECK ((brief_type = ANY (ARRAY['department'::text, 'weekly'::text, 'monthly'::text, 'incident'::text])));
alter table public.founder_department_briefs add constraint founder_department_briefs_pkey PRIMARY KEY (id);
alter table public.founder_department_briefs add constraint founder_department_briefs_status_check CHECK ((status = ANY (ARRAY['completed'::text, 'failed'::text])));
alter table public.founder_financial_sources add constraint founder_financial_sources_connection_status_check CHECK ((connection_status = ANY (ARRAY['connected'::text, 'manual'::text, 'needs_connection'::text, 'planned'::text, 'not_applicable'::text])));
alter table public.founder_financial_sources add constraint founder_financial_sources_pkey PRIMARY KEY (id);
alter table public.founder_financial_sources add constraint founder_financial_sources_source_code_key UNIQUE (source_code);
alter table public.founder_financial_sources add constraint founder_financial_sources_tracking_mode_check CHECK ((tracking_mode = ANY (ARRAY['internal_ledger'::text, 'api'::text, 'bank_feed'::text, 'manual'::text, 'recurring'::text, 'usage'::text, 'transaction_fee'::text, 'mixed'::text])));
alter table public.founder_knowledge_proposals add constraint founder_knowledge_proposals_pkey PRIMARY KEY (id);
alter table public.founder_knowledge_proposals add constraint founder_knowledge_proposals_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'review'::text, 'approved'::text, 'rejected'::text, 'published'::text])));
alter table public.founder_kpi_snapshots add constraint founder_kpi_snapshots_pkey PRIMARY KEY (snapshot_date);
alter table public.founder_launch_gates add constraint founder_launch_gates_gate_code_key UNIQUE (gate_code);
alter table public.founder_launch_gates add constraint founder_launch_gates_pkey PRIMARY KEY (id);
alter table public.founder_launch_gates add constraint founder_launch_gates_severity_check CHECK ((severity = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text, 'critical'::text])));
alter table public.founder_launch_gates add constraint founder_launch_gates_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'verified'::text, 'blocked'::text, 'not_applicable'::text])));
alter table public.founder_launch_gates add constraint founder_launch_gates_verification_source_check CHECK ((verification_source = ANY (ARRAY['automated'::text, 'manual'::text, 'external'::text])));
alter table public.founder_marketing_campaigns add constraint founder_marketing_campaigns_budget_cents_check CHECK ((budget_cents >= 0));
alter table public.founder_marketing_campaigns add constraint founder_marketing_campaigns_conversions_check CHECK ((conversions >= 0));
alter table public.founder_marketing_campaigns add constraint founder_marketing_campaigns_leads_check CHECK ((leads >= 0));
alter table public.founder_marketing_campaigns add constraint founder_marketing_campaigns_pkey PRIMARY KEY (id);
alter table public.founder_marketing_campaigns add constraint founder_marketing_campaigns_spend_cents_check CHECK ((spend_cents >= 0));
alter table public.founder_marketing_campaigns add constraint founder_marketing_campaigns_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'scheduled'::text, 'active'::text, 'paused'::text, 'completed'::text, 'cancelled'::text])));
alter table public.founder_notifications add constraint founder_notifications_fingerprint_key UNIQUE (fingerprint);
alter table public.founder_notifications add constraint founder_notifications_pkey PRIMARY KEY (id);
alter table public.founder_notifications add constraint founder_notifications_severity_check CHECK ((severity = ANY (ARRAY['low'::text, 'normal'::text, 'high'::text, 'urgent'::text])));
alter table public.founder_notifications add constraint founder_notifications_status_check CHECK ((status = ANY (ARRAY['unread'::text, 'read'::text, 'dismissed'::text])));
alter table public.founder_partnership_opportunities add constraint founder_partnership_opportun_estimated_monthly_value_cent_check CHECK ((estimated_monthly_value_cents >= 0));
alter table public.founder_partnership_opportunities add constraint founder_partnership_opportunities_estimated_athletes_check CHECK ((estimated_athletes >= 0));
alter table public.founder_partnership_opportunities add constraint founder_partnership_opportunities_estimated_coaches_check CHECK ((estimated_coaches >= 0));
alter table public.founder_partnership_opportunities add constraint founder_partnership_opportunities_opportunity_type_check CHECK ((opportunity_type = ANY (ARRAY['school'::text, 'district'::text, 'club'::text, 'team'::text, 'brand'::text, 'partner'::text, 'other'::text])));
alter table public.founder_partnership_opportunities add constraint founder_partnership_opportunities_pkey PRIMARY KEY (id);
alter table public.founder_partnership_opportunities add constraint founder_partnership_opportunities_stage_check CHECK ((stage = ANY (ARRAY['research'::text, 'qualified'::text, 'discovery'::text, 'pilot'::text, 'proposal'::text, 'legal'::text, 'won'::text, 'lost'::text])));
alter table public.founder_partnership_proposals add constraint founder_partnership_proposals_pkey PRIMARY KEY (id);
alter table public.founder_partnership_proposals add constraint founder_partnership_proposals_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'review'::text, 'approved'::text, 'sent'::text, 'accepted'::text, 'rejected'::text, 'retired'::text])));
alter table public.founder_people_roles add constraint founder_people_roles_pkey PRIMARY KEY (id);
alter table public.founder_people_roles add constraint founder_people_roles_priority_check CHECK ((priority = ANY (ARRAY['low'::text, 'normal'::text, 'high'::text, 'urgent'::text])));
alter table public.founder_people_roles add constraint founder_people_roles_role_type_check CHECK ((role_type = ANY (ARRAY['founder'::text, 'human'::text, 'ai'::text, 'future_hire'::text, 'contractor'::text])));
alter table public.founder_people_roles add constraint founder_people_roles_status_check CHECK ((status = ANY (ARRAY['active'::text, 'planned'::text, 'hiring'::text, 'filled'::text, 'paused'::text, 'closed'::text])));
alter table public.founder_program_releases add constraint founder_program_releases_pkey PRIMARY KEY (id);
alter table public.founder_program_releases add constraint founder_program_releases_program_code_component_program_ver_key UNIQUE (program_code, component, program_version);
alter table public.founder_program_releases add constraint founder_program_releases_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'review'::text, 'approved'::text, 'published'::text, 'retired'::text])));
alter table public.founder_risk_register add constraint founder_risk_register_likelihood_check CHECK ((likelihood = ANY (ARRAY['unlikely'::text, 'possible'::text, 'likely'::text])));
alter table public.founder_risk_register add constraint founder_risk_register_pkey PRIMARY KEY (id);
alter table public.founder_risk_register add constraint founder_risk_register_severity_check CHECK ((severity = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text, 'critical'::text])));
alter table public.founder_risk_register add constraint founder_risk_register_status_check CHECK ((status = ANY (ARRAY['open'::text, 'mitigating'::text, 'accepted'::text, 'resolved'::text, 'closed'::text])));
alter table public.founder_skool_posts add constraint founder_skool_posts_audience_check CHECK ((audience = ANY (ARRAY['athletes'::text, 'coaches'::text, 'parents'::text, 'athletes_and_coaches'::text, 'everyone'::text])));
alter table public.founder_skool_posts add constraint founder_skool_posts_pkey PRIMARY KEY (id);
alter table public.founder_skool_posts add constraint founder_skool_posts_post_type_check CHECK ((post_type = ANY (ARRAY['discussion'::text, 'education'::text, 'challenge'::text, 'announcement'::text, 'poll'::text, 'spotlight'::text, 'recap'::text])));
alter table public.founder_skool_posts add constraint founder_skool_posts_source_check CHECK ((source = ANY (ARRAY['ai'::text, 'founder'::text])));
alter table public.founder_skool_posts add constraint founder_skool_posts_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'approved'::text, 'posted'::text, 'skipped'::text])));
alter table public.founder_sops add constraint founder_sops_pkey PRIMARY KEY (id);
alter table public.founder_sops add constraint founder_sops_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'review'::text, 'approved'::text, 'active'::text, 'retired'::text])));
alter table public.founder_support_triage add constraint founder_support_triage_pkey PRIMARY KEY (id);
alter table public.founder_support_triage add constraint founder_support_triage_priority_check CHECK ((priority = ANY (ARRAY['low'::text, 'normal'::text, 'high'::text, 'urgent'::text])));
alter table public.founder_support_triage add constraint founder_support_triage_request_source_check CHECK ((request_source = ANY (ARRAY['member'::text, 'public'::text])));
alter table public.founder_support_triage add constraint founder_support_triage_request_source_request_id_key UNIQUE (request_source, request_id);
alter table public.founder_support_triage add constraint founder_support_triage_triage_status_check CHECK ((triage_status = ANY (ARRAY['new'::text, 'reviewed'::text, 'draft_ready'::text, 'waiting_founder'::text, 'resolved'::text])));
alter table public.founder_web_events add constraint founder_web_events_pkey PRIMARY KEY (id);
alter table public.founder_website_projects add constraint founder_website_projects_pkey PRIMARY KEY (id);
alter table public.founder_website_projects add constraint founder_website_projects_source_system_check CHECK ((source_system = ANY (ARRAY['auto'::text, 'github_vercel'::text, 'chatgpt_site'::text, 'external'::text])));
alter table public.founder_website_projects add constraint founder_website_projects_status_check CHECK ((status = ANY (ARRAY['requested'::text, 'proposal_ready'::text, 'approved_for_build'::text, 'building'::text, 'preview_ready'::text, 'approved_for_publish'::text, 'publishing'::text, 'published'::text, 'blocked_external_editor'::text, 'failed'::text, 'cancelled'::text])));
alter table public.organizations add constraint organizations_pkey PRIMARY KEY (id);
alter table public.audit_log add constraint audit_log_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES profiles(user_id) ON DELETE SET NULL;
alter table public.founder_ai_authorizations add constraint founder_ai_authorizations_presentation_id_fkey FOREIGN KEY (presentation_id) REFERENCES founder_ai_presentations(id) ON DELETE SET NULL;
alter table public.founder_ai_authorizations add constraint founder_ai_authorizations_project_id_fkey FOREIGN KEY (project_id) REFERENCES founder_ai_collaboration_projects(id) ON DELETE CASCADE;
alter table public.founder_ai_collaboration_projects add constraint founder_ai_collaboration_projects_created_by_agent_code_fkey FOREIGN KEY (created_by_agent_code) REFERENCES founder_ai_agents(code) ON UPDATE CASCADE;
alter table public.founder_ai_collaboration_projects add constraint founder_ai_collaboration_projects_lead_agent_code_fkey FOREIGN KEY (lead_agent_code) REFERENCES founder_ai_agents(code) ON UPDATE CASCADE;
alter table public.founder_ai_execution_jobs add constraint founder_ai_execution_jobs_task_id_fkey FOREIGN KEY (task_id) REFERENCES founder_ai_tasks(id) ON DELETE CASCADE;
alter table public.founder_ai_objectives add constraint founder_ai_objectives_owner_agent_code_fkey FOREIGN KEY (owner_agent_code) REFERENCES founder_ai_agents(code) ON UPDATE CASCADE;
alter table public.founder_ai_presentations add constraint founder_ai_presentations_presenting_agent_code_fkey FOREIGN KEY (presenting_agent_code) REFERENCES founder_ai_agents(code) ON UPDATE CASCADE;
alter table public.founder_ai_presentations add constraint founder_ai_presentations_project_id_fkey FOREIGN KEY (project_id) REFERENCES founder_ai_collaboration_projects(id) ON DELETE SET NULL;
alter table public.founder_ai_project_members add constraint founder_ai_project_members_agent_code_fkey FOREIGN KEY (agent_code) REFERENCES founder_ai_agents(code) ON UPDATE CASCADE;
alter table public.founder_ai_project_members add constraint founder_ai_project_members_project_id_fkey FOREIGN KEY (project_id) REFERENCES founder_ai_collaboration_projects(id) ON DELETE CASCADE;
alter table public.founder_ai_runs add constraint founder_ai_runs_agent_code_fkey FOREIGN KEY (agent_code) REFERENCES founder_ai_agents(code) ON UPDATE CASCADE;
alter table public.founder_ai_runs add constraint founder_ai_runs_task_id_fkey FOREIGN KEY (task_id) REFERENCES founder_ai_tasks(id) ON DELETE CASCADE;
alter table public.founder_ai_tasks add constraint founder_ai_tasks_agent_code_fkey FOREIGN KEY (agent_code) REFERENCES founder_ai_agents(code) ON UPDATE CASCADE;
alter table public.founder_ai_tasks add constraint founder_ai_tasks_objective_id_fkey FOREIGN KEY (objective_id) REFERENCES founder_ai_objectives(id) ON DELETE SET NULL;
alter table public.founder_ai_tasks add constraint founder_ai_tasks_parent_task_id_fkey FOREIGN KEY (parent_task_id) REFERENCES founder_ai_tasks(id) ON DELETE SET NULL;
alter table public.founder_ai_work_events add constraint founder_ai_work_events_agent_code_fkey FOREIGN KEY (agent_code) REFERENCES founder_ai_agents(code) ON UPDATE CASCADE;
alter table public.founder_ai_work_events add constraint founder_ai_work_events_project_id_fkey FOREIGN KEY (project_id) REFERENCES founder_ai_collaboration_projects(id) ON DELETE CASCADE;
alter table public.founder_approvals add constraint founder_approvals_objective_id_fkey FOREIGN KEY (objective_id) REFERENCES founder_ai_objectives(id) ON DELETE SET NULL;
alter table public.founder_approvals add constraint founder_approvals_requested_by_agent_code_fkey FOREIGN KEY (requested_by_agent_code) REFERENCES founder_ai_agents(code) ON UPDATE CASCADE;
alter table public.founder_approvals add constraint founder_approvals_task_id_fkey FOREIGN KEY (task_id) REFERENCES founder_ai_tasks(id) ON DELETE SET NULL;
alter table public.founder_crm_leads add constraint founder_crm_leads_assigned_agent_code_fkey FOREIGN KEY (assigned_agent_code) REFERENCES founder_ai_agents(code) ON UPDATE CASCADE;
alter table public.founder_department_briefs add constraint founder_department_briefs_lead_agent_code_fkey FOREIGN KEY (lead_agent_code) REFERENCES founder_ai_agents(code) ON UPDATE CASCADE;
alter table public.founder_launch_gates add constraint founder_launch_gates_owner_agent_code_fkey FOREIGN KEY (owner_agent_code) REFERENCES founder_ai_agents(code) ON UPDATE CASCADE;
alter table public.founder_partnership_opportunities add constraint founder_partnership_opportunities_assigned_agent_code_fkey FOREIGN KEY (assigned_agent_code) REFERENCES founder_ai_agents(code) ON UPDATE CASCADE;
alter table public.founder_partnership_opportunities add constraint founder_partnership_opportunities_linked_organization_id_fkey FOREIGN KEY (linked_organization_id) REFERENCES organizations(id) ON DELETE SET NULL;
alter table public.founder_partnership_proposals add constraint founder_partnership_proposals_opportunity_id_fkey FOREIGN KEY (opportunity_id) REFERENCES founder_partnership_opportunities(id) ON DELETE CASCADE;
alter table public.founder_risk_register add constraint founder_risk_register_owner_agent_code_fkey FOREIGN KEY (owner_agent_code) REFERENCES founder_ai_agents(code) ON UPDATE CASCADE;
alter table public.founder_skool_posts add constraint founder_skool_posts_ai_agent_code_fkey FOREIGN KEY (ai_agent_code) REFERENCES founder_ai_agents(code) ON UPDATE CASCADE;
alter table public.founder_sops add constraint founder_sops_owner_agent_code_fkey FOREIGN KEY (owner_agent_code) REFERENCES founder_ai_agents(code) ON UPDATE CASCADE;
alter table public.founder_sops add constraint founder_sops_source_ai_task_id_fkey FOREIGN KEY (source_ai_task_id) REFERENCES founder_ai_tasks(id) ON DELETE SET NULL;
alter table public.founder_support_triage add constraint founder_support_triage_owner_agent_code_fkey FOREIGN KEY (owner_agent_code) REFERENCES founder_ai_agents(code) ON UPDATE CASCADE;
alter table public.organizations add constraint organizations_owner_user_id_fkey FOREIGN KEY (owner_user_id) REFERENCES profiles(user_id);
CREATE INDEX idx_audit_actor_created ON public.audit_log USING btree (actor_user_id, created_at DESC);
CREATE INDEX founder_ai_autonomy_cycles_started_idx ON public.founder_ai_autonomy_cycles USING btree (started_at DESC);
CREATE INDEX founder_ai_execution_jobs_status_idx ON public.founder_ai_execution_jobs USING btree (status, created_at DESC);
CREATE INDEX founder_ai_execution_jobs_task_idx ON public.founder_ai_execution_jobs USING btree (task_id, created_at DESC);
CREATE UNIQUE INDEX founder_ai_execution_jobs_one_active_task ON public.founder_ai_execution_jobs USING btree (task_id) WHERE (status = ANY (ARRAY['claimed'::text, 'patch_ready'::text, 'committed'::text, 'testing'::text, 'preview_ready'::text]));
CREATE INDEX founder_ai_objectives_status_idx ON public.founder_ai_objectives USING btree (status, priority, updated_at DESC);
CREATE INDEX founder_ai_runs_agent_idx ON public.founder_ai_runs USING btree (agent_code, created_at DESC);
CREATE INDEX founder_ai_runs_task_idx ON public.founder_ai_runs USING btree (task_id, created_at DESC);
CREATE INDEX founder_ai_tasks_objective_idx ON public.founder_ai_tasks USING btree (objective_id, status, sequence_no, created_at);
CREATE INDEX founder_ai_tasks_status_idx ON public.founder_ai_tasks USING btree (status, priority, created_at DESC);
CREATE UNIQUE INDEX founder_ai_tasks_source_key_uidx ON public.founder_ai_tasks USING btree (source_key) WHERE (source_key IS NOT NULL);
CREATE INDEX founder_approvals_objective_idx ON public.founder_approvals USING btree (objective_id, status, created_at DESC);
CREATE INDEX founder_approvals_status_idx ON public.founder_approvals USING btree (status, risk_level, created_at DESC);
CREATE INDEX founder_approvals_task_idx ON public.founder_approvals USING btree (task_id);
CREATE INDEX founder_cost_entries_status_idx ON public.founder_cost_entries USING btree (status, category, updated_at DESC);
CREATE INDEX founder_crm_stage_idx ON public.founder_crm_leads USING btree (stage, updated_at DESC);
CREATE INDEX founder_department_briefs_department_idx ON public.founder_department_briefs USING btree (department, created_at DESC);
CREATE INDEX founder_knowledge_status_idx ON public.founder_knowledge_proposals USING btree (status, updated_at DESC);
CREATE INDEX founder_kpi_snapshots_date_idx ON public.founder_kpi_snapshots USING btree (snapshot_date DESC);
CREATE INDEX founder_launch_gates_status_idx ON public.founder_launch_gates USING btree (status, severity, category);
CREATE INDEX founder_campaign_status_idx ON public.founder_marketing_campaigns USING btree (status, updated_at DESC);
CREATE INDEX founder_notifications_status_idx ON public.founder_notifications USING btree (status, severity, created_at DESC);
CREATE INDEX founder_partnership_stage_idx ON public.founder_partnership_opportunities USING btree (stage, updated_at DESC);
CREATE INDEX founder_partnership_proposal_status_idx ON public.founder_partnership_proposals USING btree (status, updated_at DESC);
CREATE INDEX founder_people_roles_status_idx ON public.founder_people_roles USING btree (status, department, priority);
CREATE INDEX founder_risk_register_status_idx ON public.founder_risk_register USING btree (status, severity, updated_at DESC);
CREATE INDEX founder_skool_posts_schedule_idx ON public.founder_skool_posts USING btree (scheduled_for, status);
CREATE INDEX founder_skool_posts_status_idx ON public.founder_skool_posts USING btree (status, scheduled_for);
CREATE INDEX founder_sops_status_idx ON public.founder_sops USING btree (status, department, updated_at DESC);
CREATE UNIQUE INDEX founder_sops_source_ai_task_id_uidx ON public.founder_sops USING btree (source_ai_task_id);
CREATE INDEX founder_support_triage_status_idx ON public.founder_support_triage USING btree (triage_status, priority, updated_at DESC);
CREATE INDEX founder_support_triage_request_idx ON public.founder_support_triage USING btree (request_source, request_id);
CREATE INDEX founder_web_events_session_idx ON public.founder_web_events USING btree (session_key, created_at DESC);
CREATE INDEX founder_web_events_created_idx ON public.founder_web_events USING btree (created_at DESC);
CREATE INDEX founder_web_events_type_idx ON public.founder_web_events USING btree (event_type, created_at DESC);
CREATE INDEX founder_website_projects_status_idx ON public.founder_website_projects USING btree (status, updated_at DESC);
CREATE OR REPLACE FUNCTION private.mw_authenticated_uid()
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_uid uuid:=auth.uid(); v_claims jsonb:=auth.jwt(); v_session uuid;
begin
  -- Only server credentials may intentionally use a non-user session.
  if v_claims->>'role'='service_role' then return v_uid; end if;
  if v_uid is null then return null; end if;
  begin v_session:=nullif(v_claims->>'session_id','')::uuid;
  exception when invalid_text_representation then return null; end;
  if v_session is null then return null; end if;
  if exists(select 1 from auth.sessions s where s.id=v_session and s.user_id=v_uid
    and (s.not_after is null or s.not_after>now())) then return v_uid; end if;
  return null;
end $function$
;
revoke all on function private.mw_authenticated_uid() from public, anon, authenticated, service_role;
grant execute on function private.mw_authenticated_uid() to authenticated;
grant execute on function private.mw_authenticated_uid() to service_role;
CREATE OR REPLACE FUNCTION private.mw_audit_founder_os_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_actor uuid := private.mw_authenticated_uid();
  v_role public.mw_app_role;
  v_old jsonb;
  v_new jsonb;
  v_target_id text;
begin
  select p.role into v_role from public.profiles p where p.user_id=v_actor;

  if tg_op='INSERT' then
    v_new := to_jsonb(new) - 'contact_email' - 'response_draft';
    v_target_id := coalesce(v_new->>'id',v_new->>'snapshot_date','');
  elsif tg_op='UPDATE' then
    v_old := to_jsonb(old) - 'contact_email' - 'response_draft';
    v_new := to_jsonb(new) - 'contact_email' - 'response_draft';
    v_target_id := coalesce(v_new->>'id',v_new->>'snapshot_date',v_old->>'id',v_old->>'snapshot_date','');
  else
    v_old := to_jsonb(old) - 'contact_email' - 'response_draft';
    v_target_id := coalesce(v_old->>'id',v_old->>'snapshot_date','');
  end if;

  insert into public.audit_log(
    actor_user_id,actor_role,action,target_type,target_id,old_value,new_value,reason,created_at
  ) values (
    v_actor,v_role,lower(tg_op)||'_founder_os',tg_table_name,v_target_id,
    v_old,v_new,'Founder OS change',now()
  );

  if tg_op='DELETE' then return old; end if;
  return new;
end $function$
;
revoke all on function private.mw_audit_founder_os_change() from public, anon, authenticated, service_role;
grant execute on function private.mw_audit_founder_os_change() to service_role;
CREATE OR REPLACE FUNCTION public.mw_autonomy_begin_cycle(p_limit integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_cfg public.founder_ai_autonomy_config%rowtype;
  v_cycle_id uuid;
  v_limit integer;
  v_done_today integer;
  v_claimed uuid[];
  v_tasks jsonb := '[]'::jsonb;
  v_created integer := 0;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;

  update public.founder_ai_tasks
  set status='queued',
      metadata=coalesce(metadata,'{}'::jsonb) || jsonb_build_object(
        'autonomy_recovered_at',now(),
        'autonomy_recovery_reason','stale in_progress lease'
      ),
      updated_at=now()
  where status='in_progress'
    and coalesce(requires_approval,false)=false
    and (metadata->>'autonomy_claimed_at') is not null
    and (metadata->>'autonomy_claimed_at')::timestamptz < now()-interval '35 minutes';

  update public.founder_ai_autonomy_cycles
  set status='failed',completed_at=now(),note=coalesce(note,'Autonomy cycle exceeded its lease and was recovered.')
  where status='running' and started_at < now()-interval '35 minutes';

  select * into v_cfg
  from public.founder_ai_autonomy_config
  where singleton=true
  for update;

  if not found then
    raise exception 'Autonomy configuration missing';
  end if;

  if not v_cfg.enabled then
    insert into public.founder_ai_autonomy_cycles(status,completed_at,note)
    values('skipped',now(),coalesce(v_cfg.paused_reason,'Autonomous operating loop is paused.'))
    returning id into v_cycle_id;
    return jsonb_build_object('enabled',false,'cycle_id',v_cycle_id,'tasks','[]'::jsonb);
  end if;

  v_created := private.mw_sync_ai_operating_queue_worker();

  select coalesce(sum(completed_count),0) into v_done_today
  from public.founder_ai_autonomy_cycles
  where started_at >= date_trunc('day',now())
    and status in ('completed','partial','failed');

  v_limit := least(
    coalesce(nullif(p_limit,0),v_cfg.max_tasks_per_cycle),
    v_cfg.max_tasks_per_cycle,
    greatest(0,v_cfg.daily_task_cap-v_done_today)
  );

  insert into public.founder_ai_autonomy_cycles(status,metadata)
  values('running',jsonb_build_object('signals_created',v_created,'daily_completed_before',v_done_today))
  returning id into v_cycle_id;

  if v_limit <= 0 then
    update public.founder_ai_autonomy_cycles
    set status='skipped',completed_at=now(),note='Daily autonomous task cap reached.'
    where id=v_cycle_id;
    update public.founder_ai_autonomy_config set last_cycle_at=now(),updated_at=now() where singleton=true;
    return jsonb_build_object('enabled',true,'cycle_id',v_cycle_id,'daily_cap_reached',true,'tasks','[]'::jsonb);
  end if;

  with candidates as (
    select t.id
    from public.founder_ai_tasks t
    join public.founder_ai_agents a on a.code=t.agent_code and a.status='active'
    where t.status='queued'
      and coalesce(t.requires_approval,false)=false
      and not exists (
        select 1
        from jsonb_array_elements_text(coalesce(t.depends_on,'[]'::jsonb)) dep(value)
        where not exists (
          select 1 from public.founder_ai_tasks d
          where d.id::text=dep.value and d.status='completed'
        )
      )
      and (
        t.objective_id is null
        or not exists (
          select 1
          from public.founder_ai_tasks prior
          where prior.objective_id=t.objective_id
            and coalesce(prior.sequence_no,2147483647) < coalesce(t.sequence_no,2147483647)
            and prior.status not in ('completed','cancelled')
        )
      )
    order by
      case t.priority when 'urgent' then 1 when 'high' then 2 when 'normal' then 3 else 4 end,
      t.created_at asc
    for update of t skip locked
    limit v_limit
  )
  select array_agg(id) into v_claimed from candidates;

  if coalesce(array_length(v_claimed,1),0)=0 then
    update public.founder_ai_autonomy_cycles
    set status='skipped',completed_at=now(),note='No approval-free dependency-ready work was queued.'
    where id=v_cycle_id;
    update public.founder_ai_autonomy_config set last_cycle_at=now(),updated_at=now() where singleton=true;
    return jsonb_build_object('enabled',true,'cycle_id',v_cycle_id,'tasks','[]'::jsonb,'signals_created',v_created);
  end if;

  update public.founder_ai_tasks
  set status='in_progress',
      metadata=coalesce(metadata,'{}'::jsonb) || jsonb_build_object(
        'autonomy_cycle_id',v_cycle_id,
        'autonomy_claimed_at',now()
      ),
      updated_at=now()
  where id=any(v_claimed);

  update public.founder_ai_autonomy_cycles
  set claimed_count=array_length(v_claimed,1)
  where id=v_cycle_id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'task',jsonb_build_object(
        'id',t.id,'title',t.title,'description',t.description,'department',t.department,
        'priority',t.priority,'source',t.source,'source_key',t.source_key,
        'objective_id',t.objective_id,'sequence_no',t.sequence_no,'metadata',t.metadata
      ),
      'agent',jsonb_build_object(
        'code',a.code,'name',a.name,'title',a.title,'department',a.department,
        'manager_code',a.manager_code,'org_level',a.org_level,'mission',a.mission,
        'responsibilities',a.responsibilities,'kpis',a.kpis,'authority_level',a.authority_level,
        'oversight_mode',a.oversight_mode,'allowed_tools',a.allowed_tools,'escalation_rules',a.escalation_rules
      ),
      'prior_work',coalesce((
        select jsonb_agg(jsonb_build_object(
          'agent_code',p.agent_code,'title',p.title,'output_summary',left(coalesce(p.output_summary,''),5000),
          'sequence_no',p.sequence_no,'completed_at',p.completed_at
        ) order by p.sequence_no,p.completed_at)
        from public.founder_ai_tasks p
        where t.objective_id is not null
          and p.objective_id=t.objective_id
          and p.status='completed'
          and coalesce(p.sequence_no,0) < coalesce(t.sequence_no,2147483647)
      ),'[]'::jsonb)
    )
    order by case t.priority when 'urgent' then 1 when 'high' then 2 when 'normal' then 3 else 4 end,t.created_at
  ),'[]'::jsonb)
  into v_tasks
  from public.founder_ai_tasks t
  join public.founder_ai_agents a on a.code=t.agent_code
  where t.id=any(v_claimed);

  update public.founder_ai_autonomy_config
  set last_cycle_at=now(),updated_at=now()
  where singleton=true;

  return jsonb_build_object(
    'enabled',true,
    'cycle_id',v_cycle_id,
    'safe_mode',v_cfg.safe_mode,
    'signals_created',v_created,
    'tasks',v_tasks
  );
end
$function$
;
revoke all on function public.mw_autonomy_begin_cycle(p_limit integer) from public, anon, authenticated, service_role;
grant execute on function public.mw_autonomy_begin_cycle(p_limit integer) to service_role;
CREATE OR REPLACE FUNCTION public.mw_autonomy_begin_cycle_v2(p_limit integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_cfg public.founder_ai_autonomy_config%rowtype;
  v_cycle_id uuid;
  v_limit integer;
  v_processed_today integer;
  v_claimed uuid[];
  v_tasks jsonb := '[]'::jsonb;
  v_created integer := 0;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;

  update public.founder_ai_tasks
  set status='queued',
      metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object(
        'autonomy_recovered_at',now(),
        'autonomy_recovery_reason','stale in_progress lease'
      ),
      updated_at=now()
  where status='in_progress'
    and coalesce(requires_approval,false)=false
    and (metadata->>'autonomy_claimed_at') is not null
    and (metadata->>'autonomy_claimed_at')::timestamptz < now()-interval '35 minutes';

  update public.founder_ai_autonomy_cycles
  set status='failed',completed_at=now(),note=coalesce(note,'Autonomy cycle exceeded its lease and was recovered.')
  where status='running' and started_at < now()-interval '35 minutes';

  select * into v_cfg
  from public.founder_ai_autonomy_config
  where singleton=true
  for update;

  if not found then raise exception 'Autonomy configuration missing'; end if;

  if not v_cfg.enabled then
    insert into public.founder_ai_autonomy_cycles(status,completed_at,note)
    values('skipped',now(),coalesce(v_cfg.paused_reason,'Autonomous operating loop is paused.'))
    returning id into v_cycle_id;
    return jsonb_build_object('enabled',false,'cycle_id',v_cycle_id,'tasks','[]'::jsonb);
  end if;

  v_created := private.mw_sync_ai_operating_queue_worker();

  select coalesce(sum(completed_count+blocked_count+approval_count),0)
  into v_processed_today
  from public.founder_ai_autonomy_cycles
  where started_at>=date_trunc('day',now())
    and status in ('completed','partial','failed');

  v_limit:=least(
    coalesce(nullif(p_limit,0),v_cfg.max_tasks_per_cycle),
    v_cfg.max_tasks_per_cycle,
    greatest(0,v_cfg.daily_task_cap-v_processed_today)
  );

  insert into public.founder_ai_autonomy_cycles(status,metadata)
  values('running',jsonb_build_object('signals_created',v_created,'daily_processed_before',v_processed_today,'evidence_gated',true))
  returning id into v_cycle_id;

  if v_limit<=0 then
    update public.founder_ai_autonomy_cycles
    set status='skipped',completed_at=now(),note='Daily autonomous task cap reached.'
    where id=v_cycle_id;
    update public.founder_ai_autonomy_config set last_cycle_at=now(),updated_at=now() where singleton=true;
    return jsonb_build_object('enabled',true,'cycle_id',v_cycle_id,'daily_cap_reached',true,'tasks','[]'::jsonb);
  end if;

  with candidates as (
    select t.id
    from public.founder_ai_tasks t
    join public.founder_ai_agents a on a.code=t.agent_code and a.status='active'
    where t.status='queued'
      and coalesce(t.requires_approval,false)=false
      and (
        t.source='system_signal'
        or coalesce(t.metadata->>'autonomy_safe','false')='true'
        or lower(t.title) ~ '^(analyze|analyse|design|draft|prepare|review|audit|research|plan|triage|reconcile|document|summarize|assess|investigate|map|define|evaluate|study)\M'
      )
      and (
        coalesce(t.metadata->>'autonomy_safe','false')='true'
        or lower(t.title) !~ '\m(implement|repair|fix|deploy|publish|send|configure|provision|connect|upload|install|migrate|modify|delete|release|execute|activate|approve|deny|refund|charge|pay|verify|validate|test)\M'
      )
      and not exists (
        select 1
        from jsonb_array_elements_text(coalesce(t.depends_on,'[]'::jsonb)) dep(value)
        where not exists(
          select 1 from public.founder_ai_tasks d
          where d.id::text=dep.value and d.status='completed'
        )
      )
      and (
        t.objective_id is null
        or not exists(
          select 1
          from public.founder_ai_tasks prior
          where prior.objective_id=t.objective_id
            and coalesce(prior.sequence_no,2147483647)<coalesce(t.sequence_no,2147483647)
            and prior.status not in ('completed','cancelled')
        )
      )
    order by
      case t.priority when 'urgent' then 1 when 'high' then 2 when 'normal' then 3 else 4 end,
      t.created_at asc
    for update of t skip locked
    limit v_limit
  )
  select array_agg(id) into v_claimed from candidates;

  if coalesce(array_length(v_claimed,1),0)=0 then
    update public.founder_ai_autonomy_cycles
    set status='skipped',completed_at=now(),note='No safe, approval-free, dependency-ready analysis/drafting work was queued.'
    where id=v_cycle_id;
    update public.founder_ai_autonomy_config set last_cycle_at=now(),updated_at=now() where singleton=true;
    return jsonb_build_object('enabled',true,'cycle_id',v_cycle_id,'tasks','[]'::jsonb,'signals_created',v_created);
  end if;

  update public.founder_ai_tasks
  set status='in_progress',
      metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object(
        'autonomy_cycle_id',v_cycle_id,
        'autonomy_claimed_at',now(),
        'autonomy_mode','analysis_drafting_only'
      ),
      updated_at=now()
  where id=any(v_claimed);

  update public.founder_ai_autonomy_cycles
  set claimed_count=array_length(v_claimed,1)
  where id=v_cycle_id;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'task',jsonb_build_object(
        'id',t.id,'title',t.title,'description',t.description,'department',t.department,
        'priority',t.priority,'source',t.source,'source_key',t.source_key,
        'objective_id',t.objective_id,'sequence_no',t.sequence_no,'metadata',t.metadata
      ),
      'agent',jsonb_build_object(
        'code',a.code,'name',a.name,'title',a.title,'department',a.department,
        'manager_code',a.manager_code,'org_level',a.org_level,'mission',a.mission,
        'responsibilities',a.responsibilities,'kpis',a.kpis,'authority_level',a.authority_level,
        'oversight_mode',a.oversight_mode,'allowed_tools',a.allowed_tools,'escalation_rules',a.escalation_rules
      ),
      'prior_work',coalesce((
        select jsonb_agg(jsonb_build_object(
          'agent_code',p.agent_code,'title',p.title,'output_summary',left(coalesce(p.output_summary,''),5000),
          'sequence_no',p.sequence_no,'completed_at',p.completed_at
        ) order by p.sequence_no,p.completed_at)
        from public.founder_ai_tasks p
        where t.objective_id is not null
          and p.objective_id=t.objective_id
          and p.status='completed'
          and coalesce(p.sequence_no,0)<coalesce(t.sequence_no,2147483647)
      ),'[]'::jsonb)
    )
    order by case t.priority when 'urgent' then 1 when 'high' then 2 when 'normal' then 3 else 4 end,t.created_at
  ),'[]'::jsonb)
  into v_tasks
  from public.founder_ai_tasks t
  join public.founder_ai_agents a on a.code=t.agent_code
  where t.id=any(v_claimed);

  update public.founder_ai_autonomy_config set last_cycle_at=now(),updated_at=now() where singleton=true;

  return jsonb_build_object(
    'enabled',true,'cycle_id',v_cycle_id,'safe_mode',v_cfg.safe_mode,
    'signals_created',v_created,'tasks',v_tasks
  );
end
$function$
;
revoke all on function public.mw_autonomy_begin_cycle_v2(p_limit integer) from public, anon, authenticated, service_role;
grant execute on function public.mw_autonomy_begin_cycle_v2(p_limit integer) to service_role;
CREATE OR REPLACE FUNCTION public.mw_autonomy_complete_task(p_task_id uuid, p_cycle_id uuid, p_output text, p_model text DEFAULT NULL::text, p_review jsonb DEFAULT NULL::jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_task public.founder_ai_tasks%rowtype;
  v_agent public.founder_ai_agents%rowtype;
  v_total integer;
  v_done integer;
  v_failed integer;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;

  select * into v_task
  from public.founder_ai_tasks
  where id=p_task_id
  for update;

  if not found or v_task.status<>'in_progress' or coalesce(v_task.requires_approval,false) then
    return false;
  end if;

  select * into v_agent from public.founder_ai_agents where code=v_task.agent_code;

  update public.founder_ai_tasks
  set status='completed',
      output_summary=left(coalesce(p_output,''),12000),
      completed_at=now(),
      metadata=coalesce(metadata,'{}'::jsonb) || jsonb_build_object(
        'autonomous',true,'autonomy_cycle_id',p_cycle_id,'autonomy_completed_at',now()
      ),
      updated_at=now()
  where id=p_task_id;

  insert into public.founder_ai_runs(
    task_id,agent_code,run_type,status,model,output_summary,metadata
  )
  values(
    p_task_id,v_task.agent_code,
    case when v_agent.authority_level='draft' then 'draft' else 'analysis' end,
    'completed',coalesce(nullif(p_model,''),'gpt-5.6-sol'),left(coalesce(p_output,''),12000),
    jsonb_build_object(
      'autonomous',true,'cycle_id',p_cycle_id,'department',v_task.department,
      'oversight_mode',v_agent.oversight_mode,'review',coalesce(p_review,'{}'::jsonb)
    )
  );

  if p_review is not null and coalesce(p_review->>'reviewer_code','')<>'' then
    insert into public.founder_ai_runs(
      task_id,agent_code,run_type,status,model,output_summary,metadata
    )
    values(
      p_task_id,left(p_review->>'reviewer_code',120),'analysis','completed',
      coalesce(nullif(p_model,''),'gpt-5.6-sol'),
      left(coalesce(p_review->>'notes','Autonomous peer review completed.'),12000),
      jsonb_build_object('autonomous',true,'cycle_id',p_cycle_id,'kind','peer_review','approved',coalesce((p_review->>'approved')::boolean,true))
    );
  end if;

  update public.founder_ai_autonomy_cycles
  set completed_count=completed_count+1
  where id=p_cycle_id;

  select claimed_count,completed_count,failed_count into v_total,v_done,v_failed
  from public.founder_ai_autonomy_cycles
  where id=p_cycle_id;

  if coalesce(v_done,0)+coalesce(v_failed,0) >= coalesce(v_total,0) then
    update public.founder_ai_autonomy_cycles
    set status=case when v_failed=0 then 'completed' when v_done>0 then 'partial' else 'failed' end,
        completed_at=now()
    where id=p_cycle_id;
  end if;

  update public.founder_ai_autonomy_config
  set consecutive_failures=0,last_cycle_at=now(),updated_at=now()
  where singleton=true;

  return true;
end
$function$
;
revoke all on function public.mw_autonomy_complete_task(p_task_id uuid, p_cycle_id uuid, p_output text, p_model text, p_review jsonb) from public, anon, authenticated, service_role;
grant execute on function public.mw_autonomy_complete_task(p_task_id uuid, p_cycle_id uuid, p_output text, p_model text, p_review jsonb) to service_role;
CREATE OR REPLACE FUNCTION public.mw_autonomy_fail_task(p_task_id uuid, p_cycle_id uuid, p_error text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_failures integer;
  v_title text;
  v_total integer;
  v_done integer;
  v_failed integer;
  v_consecutive integer;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;

  select
    coalesce((metadata->>'autonomy_failures')::integer,0)+1,
    title
  into v_failures,v_title
  from public.founder_ai_tasks
  where id=p_task_id
  for update;

  if not found then return false; end if;

  update public.founder_ai_tasks
  set status=case when v_failures>=3 then 'blocked' else 'queued' end,
      output_summary=case when v_failures>=3 then left('Autonomous execution paused after repeated failures: '||coalesce(p_error,'Unknown error'),12000) else output_summary end,
      metadata=coalesce(metadata,'{}'::jsonb) || jsonb_build_object(
        'autonomy_failures',v_failures,'autonomy_last_error',left(coalesce(p_error,'Unknown error'),1500),
        'autonomy_last_failed_at',now()
      ),
      updated_at=now()
  where id=p_task_id;

  update public.founder_ai_autonomy_cycles
  set failed_count=failed_count+1
  where id=p_cycle_id;

  select claimed_count,completed_count,failed_count into v_total,v_done,v_failed
  from public.founder_ai_autonomy_cycles
  where id=p_cycle_id;

  if coalesce(v_done,0)+coalesce(v_failed,0) >= coalesce(v_total,0) then
    update public.founder_ai_autonomy_cycles
    set status=case when v_done>0 then 'partial' else 'failed' end,completed_at=now()
    where id=p_cycle_id;
  end if;

  update public.founder_ai_autonomy_config
  set consecutive_failures=consecutive_failures+1,last_cycle_at=now(),updated_at=now()
  where singleton=true
  returning consecutive_failures into v_consecutive;

  if v_failures>=3 then
    insert into public.founder_notifications(
      fingerprint,notification_type,severity,title,detail,entity_type,entity_id,action_view,status,metadata
    )
    values(
      'autonomy_task_blocked:'||p_task_id::text,'diagnostic','high',
      'AI employee task needs review',
      left(coalesce(v_title,'AI task')||' was blocked after three autonomous execution failures.',2000),
      'founder_ai_task',p_task_id::text,'ai','unread',
      jsonb_build_object('autonomy_cycle_id',p_cycle_id,'error',left(coalesce(p_error,''),1000))
    )
    on conflict (fingerprint) do update
      set status='unread',updated_at=now(),detail=excluded.detail,metadata=excluded.metadata;
  end if;

  if v_consecutive>=5 then
    update public.founder_ai_autonomy_config
    set enabled=false,
        paused_reason='Automatic safety pause after repeated autonomy failures. Founder review required.',
        updated_at=now()
    where singleton=true;
    insert into public.founder_notifications(
      fingerprint,notification_type,severity,title,detail,entity_type,entity_id,action_view,status,metadata
    )
    values(
      'autonomy_safety_pause','diagnostic','urgent',
      'AI Company autonomous loop paused itself',
      'Five consecutive autonomous task failures triggered the safety stop. Review the AI Company before resuming.',
      'founder_ai_autonomy','singleton','ai','unread',
      jsonb_build_object('cycle_id',p_cycle_id)
    )
    on conflict (fingerprint) do update
      set status='unread',updated_at=now(),detail=excluded.detail,metadata=excluded.metadata;
  end if;

  return true;
end
$function$
;
revoke all on function public.mw_autonomy_fail_task(p_task_id uuid, p_cycle_id uuid, p_error text) from public, anon, authenticated, service_role;
grant execute on function public.mw_autonomy_fail_task(p_task_id uuid, p_cycle_id uuid, p_error text) to service_role;
CREATE OR REPLACE FUNCTION public.mw_autonomy_record_task_result(p_task_id uuid, p_cycle_id uuid, p_output text, p_model text DEFAULT NULL::text, p_review jsonb DEFAULT NULL::jsonb, p_disposition text DEFAULT 'blocked_evidence'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_task public.founder_ai_tasks%rowtype;
  v_agent public.founder_ai_agents%rowtype;
  v_disposition text;
  v_status text;
  v_total integer;
  v_done integer;
  v_blocked integer;
  v_approval integer;
  v_failed integer;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;

  v_disposition:=case
    when p_disposition in ('completed_internal','blocked_evidence','founder_required','specialist_required') then p_disposition
    else 'blocked_evidence'
  end;

  select * into v_task from public.founder_ai_tasks where id=p_task_id for update;
  if not found or v_task.status<>'in_progress' or coalesce(v_task.requires_approval,false) then
    return jsonb_build_object('updated',false,'reason','Task is not eligible for autonomous result recording.');
  end if;
  select * into v_agent from public.founder_ai_agents where code=v_task.agent_code;

  v_status:=case
    when v_disposition='completed_internal' then 'completed'
    when v_disposition='founder_required' then 'waiting_approval'
    else 'blocked'
  end;

  update public.founder_ai_tasks
  set status=v_status,
      requires_approval=case when v_disposition='founder_required' then true else requires_approval end,
      approval_status=case when v_disposition='founder_required' then 'pending' else approval_status end,
      output_summary=left(coalesce(p_output,''),12000),
      completed_at=case when v_disposition='completed_internal' then now() else null end,
      metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object(
        'autonomous',true,'autonomy_cycle_id',p_cycle_id,'autonomy_result_at',now(),
        'autonomy_disposition',v_disposition
      ),
      updated_at=now()
  where id=p_task_id;

  insert into public.founder_ai_runs(task_id,agent_code,run_type,status,model,output_summary,metadata)
  values(
    p_task_id,v_task.agent_code,
    case when v_agent.authority_level='draft' then 'draft' else 'analysis' end,
    'completed',coalesce(nullif(p_model,''),'gpt-5.6-sol'),left(coalesce(p_output,''),12000),
    jsonb_build_object(
      'autonomous',true,'cycle_id',p_cycle_id,'department',v_task.department,
      'oversight_mode',v_agent.oversight_mode,'disposition',v_disposition,
      'review',coalesce(p_review,'{}'::jsonb)
    )
  );

  if p_review is not null and coalesce(p_review->>'reviewer_code','')<>'' then
    insert into public.founder_ai_runs(task_id,agent_code,run_type,status,model,output_summary,metadata)
    values(
      p_task_id,left(p_review->>'reviewer_code',120),'analysis','completed',
      coalesce(nullif(p_model,''),'gpt-5.6-sol'),
      left(coalesce(p_review->>'notes','Autonomous peer review completed.'),12000),
      jsonb_build_object(
        'autonomous',true,'cycle_id',p_cycle_id,'kind','peer_review',
        'approved',coalesce((p_review->>'approved')::boolean,true),'disposition',v_disposition
      )
    );
  end if;

  if v_disposition='founder_required' and not exists(
    select 1 from public.founder_approvals
    where task_id=p_task_id and status='pending'
  ) then
    insert into public.founder_approvals(
      task_id,objective_id,category,title,description,risk_level,status,requested_by_agent_code,requested_action
    )
    values(
      p_task_id,v_task.objective_id,'ai_task_approval',
      'Approve: '||left(v_task.title,140),
      left(coalesce(p_output,'Autonomous AI work requires Founder approval before proceeding.'),2000),
      case when v_task.priority='urgent' then 'critical' when v_task.priority='high' then 'high' else 'medium' end,
      'pending',v_task.agent_code,
      jsonb_build_object('task_id',p_task_id,'autonomy_cycle_id',p_cycle_id,'disposition',v_disposition)
    );
  end if;

  if v_disposition='specialist_required' then
    insert into public.founder_notifications(
      fingerprint,notification_type,severity,title,detail,entity_type,entity_id,action_view,status,metadata
    )
    values(
      'autonomy_specialist:'||p_task_id::text,'diagnostic','high',
      'Qualified specialist review required',
      left(v_task.title||' requires qualified human specialist review before an authoritative decision.',2000),
      'founder_ai_task',p_task_id::text,'ai','unread',
      jsonb_build_object('autonomy_cycle_id',p_cycle_id)
    )
    on conflict(fingerprint) do update
      set status='unread',updated_at=now(),detail=excluded.detail,metadata=excluded.metadata;
  end if;

  update public.founder_ai_autonomy_cycles
  set completed_count=completed_count+case when v_disposition='completed_internal' then 1 else 0 end,
      blocked_count=blocked_count+case when v_disposition in ('blocked_evidence','specialist_required') then 1 else 0 end,
      approval_count=approval_count+case when v_disposition='founder_required' then 1 else 0 end
  where id=p_cycle_id;

  select claimed_count,completed_count,blocked_count,approval_count,failed_count
  into v_total,v_done,v_blocked,v_approval,v_failed
  from public.founder_ai_autonomy_cycles
  where id=p_cycle_id;

  if coalesce(v_done,0)+coalesce(v_blocked,0)+coalesce(v_approval,0)+coalesce(v_failed,0)>=coalesce(v_total,0) then
    update public.founder_ai_autonomy_cycles
    set status=case
      when v_failed>0 and v_done=0 and v_blocked=0 and v_approval=0 then 'failed'
      when v_blocked>0 or v_approval>0 or v_failed>0 then 'partial'
      else 'completed'
    end,
    completed_at=now()
    where id=p_cycle_id;
  end if;

  update public.founder_ai_autonomy_config
  set consecutive_failures=0,last_cycle_at=now(),updated_at=now()
  where singleton=true;

  return jsonb_build_object('updated',true,'status',v_status,'disposition',v_disposition);
end
$function$
;
revoke all on function public.mw_autonomy_record_task_result(p_task_id uuid, p_cycle_id uuid, p_output text, p_model text, p_review jsonb, p_disposition text) from public, anon, authenticated, service_role;
grant execute on function public.mw_autonomy_record_task_result(p_task_id uuid, p_cycle_id uuid, p_output text, p_model text, p_review jsonb, p_disposition text) to service_role;
CREATE OR REPLACE FUNCTION public.mw_autonomy_worker_secret()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_secret text;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;
  select worker_secret into v_secret
  from public.founder_ai_autonomy_config
  where singleton=true;
  return v_secret;
end
$function$
;
revoke all on function public.mw_autonomy_worker_secret() from public, anon, authenticated, service_role;
grant execute on function public.mw_autonomy_worker_secret() to service_role;
CREATE OR REPLACE FUNCTION public.mw_current_session_active()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select private.mw_authenticated_uid() is not null
$function$
;
revoke all on function public.mw_current_session_active() from public, anon, authenticated, service_role;
grant execute on function public.mw_current_session_active() to authenticated;
grant execute on function public.mw_current_session_active() to service_role;
CREATE OR REPLACE FUNCTION public.mw_execution_claim_next()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_task public.founder_ai_tasks%rowtype;
  v_job public.founder_ai_execution_jobs%rowtype;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;

  select t.* into v_task
  from public.founder_ai_tasks t
  where t.status in ('queued','blocked')
    and coalesce(t.requires_approval,false)=false
    and coalesce(t.metadata->>'controlled_execution_candidate','false')='true'
    and t.agent_code in ('mobile_engineer','frontend_engineer','backend_platform','engineering_director')
    and not exists(
      select 1 from public.founder_ai_execution_jobs j
      where j.task_id=t.id
        and j.status in ('claimed','patch_ready','committed','testing','preview_ready')
    )
  order by
    case t.priority when 'urgent' then 1 when 'high' then 2 when 'normal' then 3 else 4 end,
    t.updated_at asc
  for update skip locked
  limit 1;

  if not found then
    return jsonb_build_object('job',null,'task',null);
  end if;

  insert into public.founder_ai_execution_jobs(
    task_id,branch_name,execution_scope,status,evidence
  )
  values(
    v_task.id,
    coalesce(nullif(v_task.metadata->>'execution_branch',''),'ai-execution/stage2'),
    coalesce(nullif(v_task.metadata->>'execution_scope',''),'frontend_app'),
    'claimed',
    jsonb_build_object(
      'claimed_by','github_actions_stage2',
      'claimed_at',now(),
      'source_task_status',v_task.status
    )
  )
  returning * into v_job;

  update public.founder_ai_tasks
  set status='in_progress',
      completed_at=null,
      metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object(
        'controlled_execution_job_id',v_job.id,
        'controlled_execution_started_at',now()
      ),
      updated_at=now()
  where id=v_task.id;

  return jsonb_build_object(
    'job',jsonb_build_object(
      'id',v_job.id,
      'task_id',v_job.task_id,
      'branch_name',v_job.branch_name,
      'execution_scope',v_job.execution_scope,
      'status',v_job.status,
      'claimed_at',v_job.claimed_at
    ),
    'task',jsonb_build_object(
      'id',v_task.id,
      'agent_code',v_task.agent_code,
      'title',v_task.title,
      'description',v_task.description,
      'department',v_task.department,
      'priority',v_task.priority,
      'source',v_task.source,
      'metadata',v_task.metadata
    ),
    'policy',jsonb_build_object(
      'production_merge',false,
      'max_files',4,
      'max_file_bytes',600000,
      'test_command','npm test',
      'allowed_prefixes',jsonb_build_array('athlete/','coach/','assets/','lib/','server/api/','server/lib/'),
      'denied_paths',jsonb_build_array(
        '.github/','vercel.json','package.json','package-lock.json','supabase/','founder/',
        'server/api/founder.js','server/api/founder-ai.js','server/api/founder-autonomous-task.js',
        'server/lib/mw-auth.js','server/api/billing.js','server/api/stripe-checkout.js','server/api/stripe-portal.js'
      )
    )
  );
end
$function$
;
revoke all on function public.mw_execution_claim_next() from public, anon, authenticated, service_role;
grant execute on function public.mw_execution_claim_next() to service_role;
CREATE OR REPLACE FUNCTION public.mw_execution_job_context(p_job_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_job public.founder_ai_execution_jobs%rowtype;
  v_task public.founder_ai_tasks%rowtype;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;
  select * into v_job from public.founder_ai_execution_jobs where id=p_job_id;
  if not found then raise exception 'Execution job not found'; end if;
  select * into v_task from public.founder_ai_tasks where id=v_job.task_id;
  return jsonb_build_object(
    'job',to_jsonb(v_job),
    'task',jsonb_build_object(
      'id',v_task.id,'agent_code',v_task.agent_code,'title',v_task.title,
      'description',v_task.description,'department',v_task.department,
      'priority',v_task.priority,'source',v_task.source,'metadata',v_task.metadata
    )
  );
end
$function$
;
revoke all on function public.mw_execution_job_context(p_job_id uuid) from public, anon, authenticated, service_role;
grant execute on function public.mw_execution_job_context(p_job_id uuid) to service_role;
CREATE OR REPLACE FUNCTION public.mw_execution_resume_next()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_job public.founder_ai_execution_jobs%rowtype;
  v_task public.founder_ai_tasks%rowtype;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;

  select j.* into v_job
  from public.founder_ai_execution_jobs j
  join public.founder_ai_tasks t on t.id=j.task_id
  where j.status in ('committed','preview_ready')
    and coalesce(j.commit_sha,'')<>''
    and t.status not in ('completed','cancelled','waiting_approval')
    and coalesce(t.requires_approval,false)=false
  order by j.updated_at asc
  for update of j skip locked
  limit 1;

  if not found then
    return jsonb_build_object('job',null,'task',null);
  end if;

  select * into v_task
  from public.founder_ai_tasks
  where id=v_job.task_id;

  update public.founder_ai_execution_jobs
  set evidence=coalesce(evidence,'{}'::jsonb)||jsonb_build_object(
        'resumed_at',now(),
        'resumed_by','github_actions_stage2'
      ),
      updated_at=now()
  where id=v_job.id
  returning * into v_job;

  update public.founder_ai_tasks
  set status='in_progress',
      completed_at=null,
      metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object(
        'controlled_execution_job_id',v_job.id,
        'controlled_execution_status',v_job.status,
        'controlled_execution_resumed_at',now()
      ),
      updated_at=now()
  where id=v_task.id;

  return jsonb_build_object(
    'job',jsonb_build_object(
      'id',v_job.id,
      'task_id',v_job.task_id,
      'branch_name',v_job.branch_name,
      'execution_scope',v_job.execution_scope,
      'status',v_job.status,
      'commit_sha',v_job.commit_sha,
      'preview_url',v_job.preview_url,
      'changed_files',v_job.changed_files,
      'test_summary',v_job.test_summary,
      'qa_summary',v_job.qa_summary,
      'security_summary',v_job.security_summary,
      'evidence',v_job.evidence,
      'updated_at',v_job.updated_at
    ),
    'task',jsonb_build_object(
      'id',v_task.id,
      'agent_code',v_task.agent_code,
      'title',v_task.title,
      'description',v_task.description,
      'department',v_task.department,
      'priority',v_task.priority,
      'source',v_task.source,
      'metadata',v_task.metadata
    ),
    'resume_stage',v_job.status
  );
end
$function$
;
revoke all on function public.mw_execution_resume_next() from public, anon, authenticated, service_role;
grant execute on function public.mw_execution_resume_next() to service_role;
CREATE OR REPLACE FUNCTION private.mw_execution_retry_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_bad integer;
  v_title text;
begin
  if new.status in ('blocked','failed') and old.status is distinct from new.status then
    select count(*) into v_bad
    from public.founder_ai_execution_jobs
    where task_id=new.task_id and status in ('blocked','failed');

    if v_bad >= 7 then
      select title into v_title from public.founder_ai_tasks where id=new.task_id;
      update public.founder_ai_tasks
      set status='blocked',
          metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object(
            'controlled_execution_candidate',false,
            'controlled_execution_retry_limit_reached',true,
            'controlled_execution_failed_attempts',v_bad,
            'controlled_execution_retry_stopped_at',now()
          ),
          updated_at=now()
      where id=new.task_id;

      insert into public.founder_notifications(
        fingerprint,notification_type,severity,title,detail,entity_type,entity_id,action_view,status,metadata
      )
      values(
        'controlled_execution_retry_limit:'||new.task_id::text,
        'diagnostic','high',
        'AI engineering retry limit reached',
        left(coalesce(v_title,'Controlled engineering task')||' was removed from autonomous execution after repeated blocked or failed attempts.',2000),
        'founder_ai_task',new.task_id::text,'ai','unread',
        jsonb_build_object('task_id',new.task_id,'failed_attempts',v_bad,'execution_job_id',new.id)
      )
      on conflict(fingerprint) do update
        set status='unread',detail=excluded.detail,metadata=excluded.metadata,updated_at=now();
    end if;
  end if;
  return new;
end
$function$
;
revoke all on function private.mw_execution_retry_guard() from public, anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION public.mw_execution_update_job(p_job_id uuid, p_state text, p_evidence jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_job public.founder_ai_execution_jobs%rowtype;
  v_task public.founder_ai_tasks%rowtype;
  v_state text;
  v_summary text;
begin
  if coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;

  if p_state not in ('patch_ready','committed','testing','preview_ready','qa_passed','blocked','failed','cancelled') then
    raise exception 'Unsupported controlled execution state';
  end if;

  select * into v_job from public.founder_ai_execution_jobs where id=p_job_id for update;
  if not found then raise exception 'Execution job not found'; end if;
  select * into v_task from public.founder_ai_tasks where id=v_job.task_id for update;

  v_state:=p_state;
  v_summary:=coalesce(p_evidence->>'summary',p_evidence->>'qa_summary',p_evidence->>'test_summary','');

  update public.founder_ai_execution_jobs
  set status=v_state,
      commit_sha=coalesce(nullif(p_evidence->>'commit_sha',''),commit_sha),
      preview_url=coalesce(nullif(p_evidence->>'preview_url',''),preview_url),
      changed_files=case when jsonb_typeof(p_evidence->'changed_files')='array' then p_evidence->'changed_files' else changed_files end,
      test_summary=coalesce(nullif(p_evidence->>'test_summary',''),test_summary),
      qa_summary=coalesce(nullif(p_evidence->>'qa_summary',''),qa_summary),
      security_summary=coalesce(nullif(p_evidence->>'security_summary',''),security_summary),
      error_text=coalesce(nullif(p_evidence->>'error',''),error_text),
      evidence=coalesce(evidence,'{}'::jsonb)||coalesce(p_evidence,'{}'::jsonb)||jsonb_build_object('last_state_at',now()),
      completed_at=case when v_state in ('qa_passed','blocked','failed','cancelled') then now() else completed_at end,
      updated_at=now()
  where id=p_job_id
  returning * into v_job;

  if v_state='qa_passed' then
    update public.founder_ai_tasks
    set status='waiting_approval',
        requires_approval=true,
        approval_status='pending',
        completed_at=null,
        output_summary=left(
          concat(
            'Controlled execution completed in non-production. ',
            coalesce(v_job.qa_summary,'QA passed.'),
            case when coalesce(v_job.preview_url,'')<>'' then E'\nPreview: '||v_job.preview_url else '' end,
            case when coalesce(v_job.commit_sha,'')<>'' then E'\nCommit: '||v_job.commit_sha else '' end
          ),12000
        ),
        metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object(
          'controlled_execution_status','qa_passed',
          'controlled_execution_job_id',v_job.id,
          'controlled_execution_commit',v_job.commit_sha,
          'controlled_execution_preview',v_job.preview_url
        ),
        updated_at=now()
    where id=v_task.id;

    if not exists(select 1 from public.founder_approvals where task_id=v_task.id and status='pending') then
      insert into public.founder_approvals(
        task_id,objective_id,category,title,description,risk_level,status,
        requested_by_agent_code,requested_action
      )
      values(
        v_task.id,v_task.objective_id,'production_merge',
        'Approve production merge: '||left(v_task.title,130),
        left(concat(
          'Non-production execution passed the configured Stage 2 gate.',
          case when coalesce(v_job.preview_url,'')<>'' then E'\nPreview: '||v_job.preview_url else '' end,
          case when coalesce(v_job.commit_sha,'')<>'' then E'\nCommit: '||v_job.commit_sha else '' end,
          case when coalesce(v_job.test_summary,'')<>'' then E'\nTests: '||v_job.test_summary else '' end,
          case when coalesce(v_job.qa_summary,'')<>'' then E'\nQA: '||v_job.qa_summary else '' end
        ),3000),
        'high','pending',v_task.agent_code,
        jsonb_build_object(
          'execution_job_id',v_job.id,
          'branch_name',v_job.branch_name,
          'commit_sha',v_job.commit_sha,
          'preview_url',v_job.preview_url,
          'changed_files',v_job.changed_files,
          'production_merge_authorized',false
        )
      );
    end if;
  elsif v_state in ('blocked','failed') then
    update public.founder_ai_tasks
    set status='blocked',
        completed_at=null,
        metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object(
          'controlled_execution_status',v_state,
          'controlled_execution_job_id',v_job.id
        ),
        updated_at=now()
    where id=v_task.id;

    insert into public.founder_notifications(
      fingerprint,notification_type,severity,title,detail,entity_type,entity_id,action_view,status,metadata
    )
    values(
      'controlled_execution:'||v_job.id::text,
      'diagnostic',
      case when v_task.priority='urgent' then 'urgent' else 'high' end,
      'Controlled AI execution needs review',
      left(coalesce(v_summary,v_job.error_text,v_task.title||' could not complete the non-production execution gate.'),2000),
      'founder_ai_execution_job',v_job.id::text,'ai','unread',
      jsonb_build_object('task_id',v_task.id,'execution_job_id',v_job.id,'state',v_state)
    )
    on conflict(fingerprint) do update
      set status='unread',severity=excluded.severity,title=excluded.title,
          detail=excluded.detail,metadata=excluded.metadata,updated_at=now();
  elsif v_state='cancelled' then
    update public.founder_ai_tasks
    set status='cancelled',updated_at=now()
    where id=v_task.id;
  else
    update public.founder_ai_tasks
    set status='in_progress',
        metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object(
          'controlled_execution_status',v_state,
          'controlled_execution_job_id',v_job.id
        ),
        updated_at=now()
    where id=v_task.id;
  end if;

  return jsonb_build_object('job',to_jsonb(v_job),'task_id',v_task.id,'state',v_state);
end
$function$
;
revoke all on function public.mw_execution_update_job(p_job_id uuid, p_state text, p_evidence jsonb) from public, anon, authenticated, service_role;
grant execute on function public.mw_execution_update_job(p_job_id uuid, p_state text, p_evidence jsonb) to service_role;
CREATE OR REPLACE FUNCTION public.mw_founder_autonomy_snapshot()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_cfg public.founder_ai_autonomy_config%rowtype;
begin
  if private.mw_authenticated_uid() is null or not private.mw_is_founder() then
    raise exception 'Founder / Owner access required' using errcode='42501';
  end if;
  select * into v_cfg from public.founder_ai_autonomy_config where singleton=true;
  return jsonb_build_object(
    'enabled',v_cfg.enabled,
    'cadence_minutes',v_cfg.cadence_minutes,
    'max_tasks_per_cycle',v_cfg.max_tasks_per_cycle,
    'daily_task_cap',v_cfg.daily_task_cap,
    'safe_mode',v_cfg.safe_mode,
    'last_cycle_at',v_cfg.last_cycle_at,
    'consecutive_failures',v_cfg.consecutive_failures,
    'paused_reason',v_cfg.paused_reason,
    'safe_queued',(select count(*) from public.founder_ai_tasks t
      where t.status='queued' and coalesce(t.requires_approval,false)=false
        and (t.source='system_signal' or coalesce(t.metadata->>'autonomy_safe','false')='true'
          or lower(t.title) ~ '^(analyze|analyse|design|draft|prepare|review|audit|research|plan|triage|reconcile|document|summarize|assess|investigate|map|define|evaluate|study)\M')
        and (coalesce(t.metadata->>'autonomy_safe','false')='true'
          or lower(t.title) !~ '\m(implement|repair|fix|deploy|publish|send|configure|provision|connect|upload|install|migrate|modify|delete|release|execute|activate|approve|deny|refund|charge|pay|verify|validate|test)\M')
    ),
    'waiting_approval',(select count(*) from public.founder_ai_tasks where status='waiting_approval' or (requires_approval and approval_status='pending')),
    'blocked',(select count(*) from public.founder_ai_tasks where status='blocked'),
    'autonomous_completed_24h',(select count(*) from public.founder_ai_tasks where completed_at>=now()-interval '24 hours' and coalesce((metadata->>'autonomous')::boolean,false) and metadata->>'autonomy_disposition'='completed_internal'),
    'last_cycles',coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',c.id,'status',c.status,'claimed_count',c.claimed_count,'completed_count',c.completed_count,
        'blocked_count',c.blocked_count,'approval_count',c.approval_count,'failed_count',c.failed_count,
        'note',c.note,'started_at',c.started_at,'completed_at',c.completed_at
      ) order by c.started_at desc)
      from (select * from public.founder_ai_autonomy_cycles order by started_at desc limit 12) c
    ),'[]'::jsonb)
  );
end
$function$
;
revoke all on function public.mw_founder_autonomy_snapshot() from public, anon, authenticated, service_role;
grant execute on function public.mw_founder_autonomy_snapshot() to authenticated;
CREATE OR REPLACE FUNCTION public.mw_founder_set_ai_autonomy(p_enabled boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if private.mw_authenticated_uid() is null or not private.mw_is_founder() then
    raise exception 'Founder / Owner access required' using errcode='42501';
  end if;
  update public.founder_ai_autonomy_config
  set enabled=p_enabled,
      paused_reason=case when p_enabled then null else 'Paused by Founder.' end,
      consecutive_failures=case when p_enabled then 0 else consecutive_failures end,
      updated_at=now()
  where singleton=true;
  return public.mw_founder_autonomy_snapshot();
end
$function$
;
revoke all on function public.mw_founder_set_ai_autonomy(p_enabled boolean) from public, anon, authenticated, service_role;
grant execute on function public.mw_founder_set_ai_autonomy(p_enabled boolean) to authenticated;
CREATE OR REPLACE FUNCTION private.mw_notify_autonomy_evidence_block()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if new.status='blocked'
     and new.priority in ('high','urgent')
     and coalesce(new.metadata->>'autonomy_disposition','') in ('blocked_evidence','blocked_access')
     and (
       old.status is distinct from new.status
       or coalesce(old.metadata->>'autonomy_disposition','') is distinct from coalesce(new.metadata->>'autonomy_disposition','')
     ) then
    insert into public.founder_notifications(
      fingerprint,notification_type,severity,title,detail,entity_type,entity_id,action_view,status,metadata
    )
    values(
      'autonomy_evidence:'||new.id::text,
      'diagnostic',
      case when new.priority='urgent' then 'urgent' else 'high' end,
      'AI Company needs evidence to continue',
      left(coalesce(new.title,'AI task')||' is blocked because the AI employee could not verify the requested work with its current evidence or authorized access.',2000),
      'founder_ai_task',new.id::text,'ai','unread',
      jsonb_build_object('task_id',new.id,'agent_code',new.agent_code,'disposition',new.metadata->>'autonomy_disposition')
    )
    on conflict(fingerprint) do update set
      severity=excluded.severity,
      title=excluded.title,
      detail=excluded.detail,
      status='unread',
      metadata=excluded.metadata,
      updated_at=now();
  end if;
  return new;
end
$function$
;
revoke all on function private.mw_notify_autonomy_evidence_block() from public, anon, authenticated, service_role;
CREATE OR REPLACE FUNCTION private.mw_sync_ai_operating_queue_worker()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_created integer := 0;
  v_count integer := 0;
begin
  update public.founder_ai_tasks t
  set status='completed',
      completed_at=coalesce(t.completed_at,now()),
      output_summary=coalesce(t.output_summary,'System signal resolved: the associated launch gate is now verified.'),
      updated_at=now()
  from public.founder_launch_gates g
  where t.source_key='launch_gate:'||g.gate_code
    and g.status='verified'
    and t.status in ('queued','in_progress','blocked');

  update public.founder_ai_tasks t
  set status='completed',
      completed_at=coalesce(t.completed_at,now()),
      output_summary=coalesce(t.output_summary,'System signal resolved: the associated risk is resolved or closed.'),
      updated_at=now()
  from public.founder_risk_register r
  where t.source_key='risk:'||r.id::text
    and r.status in ('resolved','closed')
    and t.status in ('queued','in_progress','blocked');

  update public.founder_ai_tasks t
  set status='cancelled',
      output_summary=coalesce(t.output_summary,'Source notification was dismissed by the Founder.'),
      updated_at=now()
  from public.founder_notifications n
  where t.source_key='notification:'||n.id::text
    and n.status='dismissed'
    and t.status in ('queued','in_progress','blocked');

  insert into public.founder_ai_tasks(
    agent_code,title,description,department,priority,status,source,source_key,
    requires_approval,approval_status,metadata
  )
  select
    case n.notification_type
      when 'coach_application' then 'operations_director'
      when 'billing' then 'controller'
      when 'support' then 'support_manager'
      when 'public_support' then 'support_manager'
      when 'account_deletion' then 'legal_risk'
      when 'diagnostic' then 'release_qa'
      else 'chief_of_staff'
    end,
    case n.notification_type
      when 'coach_application' then 'Analyze Coach application review item'
      when 'billing' then 'Analyze billing exception'
      when 'support' then 'Triage member support signal'
      when 'public_support' then 'Triage website support signal'
      when 'account_deletion' then 'Prepare account-deletion compliance review'
      when 'diagnostic' then 'Analyze launch diagnostic error'
      else 'Analyze Founder notification'
    end,
    concat(n.title,case when coalesce(n.detail,'')<>'' then E'\n' || n.detail else '' end),
    case n.notification_type
      when 'coach_application' then 'Operations'
      when 'billing' then 'Finance'
      when 'support' then 'Customer Success'
      when 'public_support' then 'Customer Success'
      when 'account_deletion' then 'Legal / Compliance'
      when 'diagnostic' then 'Technology'
      else 'Executive Office'
    end,
    case when n.severity='urgent' then 'urgent' when n.severity='high' then 'high' else 'normal' end,
    'queued','system_signal','notification:'||n.id::text,
    false,null,
    jsonb_build_object('signal_type','founder_notification','notification_id',n.id,'action_view',n.action_view)
  from public.founder_notifications n
  where n.status='unread'
    and n.severity in ('urgent','high')
    and not exists(select 1 from public.founder_ai_tasks t where t.source_key='notification:'||n.id::text)
  on conflict (source_key) where source_key is not null do nothing;
  get diagnostics v_count = row_count;
  v_created := v_created + v_count;

  insert into public.founder_ai_tasks(
    agent_code,title,description,department,priority,status,source,source_key,
    requires_approval,approval_status,metadata
  )
  select
    coalesce(r.owner_agent_code,'legal_risk'),
    'Analyze risk: '||r.title,
    concat(coalesce(r.description,''),case when coalesce(r.mitigation,'')<>'' then E'\nCurrent mitigation: '||r.mitigation else '' end),
    case
      when r.category ilike '%security%' or r.category ilike '%deployment%' then 'Technology'
      when r.category ilike '%app store%' or r.category ilike '%legal%' or r.category ilike '%privacy%' then 'Legal / Compliance'
      when r.category ilike '%website%' then 'Product'
      else 'Executive Office'
    end,
    case when r.severity='critical' then 'urgent' else 'high' end,
    'queued','system_signal','risk:'||r.id::text,
    false,null,
    jsonb_build_object('signal_type','risk','risk_id',r.id,'severity',r.severity)
  from public.founder_risk_register r
  where r.status in ('open','mitigating')
    and r.severity in ('high','critical')
    and not exists(select 1 from public.founder_ai_tasks t where t.source_key='risk:'||r.id::text)
  on conflict (source_key) where source_key is not null do nothing;
  get diagnostics v_count = row_count;
  v_created := v_created + v_count;

  insert into public.founder_ai_tasks(
    agent_code,title,description,department,priority,status,source,source_key,
    requires_approval,approval_status,metadata
  )
  select
    coalesce(g.owner_agent_code,'release_qa'),
    'Prepare launch gate: '||g.title,
    concat(coalesce(g.description,''),case when coalesce(g.evidence,'')<>'' then E'\nCurrent evidence: '||g.evidence else '' end),
    case
      when g.category ilike '%app store%' or g.category ilike '%compliance%' then 'Legal / Compliance'
      when g.category ilike '%billing%' then 'Finance'
      when g.category ilike '%website%' then 'Product'
      else 'Technology'
    end,
    case when g.status='blocked' then 'urgent' else 'high' end,
    'queued','system_signal','launch_gate:'||g.gate_code,
    false,null,
    jsonb_build_object('signal_type','launch_gate','gate_code',g.gate_code,'gate_status',g.status)
  from public.founder_launch_gates g
  where g.required
    and g.status in ('pending','blocked')
    and g.gate_code<>'founder_go_live'
    and not exists(select 1 from public.founder_ai_tasks t where t.source_key='launch_gate:'||g.gate_code)
  on conflict (source_key) where source_key is not null do nothing;
  get diagnostics v_count = row_count;
  v_created := v_created + v_count;

  return v_created;
end
$function$
;
revoke all on function private.mw_sync_ai_operating_queue_worker() from public, anon, authenticated, service_role;
create policy mw_audit_admin_select on public.audit_log as PERMISSIVE for SELECT to authenticated using (((( SELECT private.mw_current_role() AS mw_current_role) = 'admin'::mw_app_role) AND (actor_role <> 'founder_owner'::mw_app_role)));
create policy mw_audit_founder_select on public.audit_log as PERMISSIVE for SELECT to authenticated using (( SELECT private.mw_is_founder() AS mw_is_founder));
create policy mw_live_session_required on public.audit_log as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT on public.audit_log to authenticated;
create policy mw_founder_select_founder_ai_agents on public.founder_ai_agents as PERMISSIVE for SELECT to authenticated using (private.mw_is_founder());
create policy mw_live_session_required on public.founder_ai_agents as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_ai_agents to authenticated;
create policy founder_owner_all on public.founder_ai_authority_rules as PERMISSIVE for ALL to authenticated using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = auth.uid()) AND (p.role = 'founder_owner'::mw_app_role) AND (p.account_status = 'active'::mw_account_status))))) with check ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = auth.uid()) AND (p.role = 'founder_owner'::mw_app_role) AND (p.account_status = 'active'::mw_account_status)))));
create policy mw_live_session_required on public.founder_ai_authority_rules as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_ai_authority_rules to authenticated;
create policy founder_owner_all on public.founder_ai_authorizations as PERMISSIVE for ALL to authenticated using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = auth.uid()) AND (p.role = 'founder_owner'::mw_app_role) AND (p.account_status = 'active'::mw_account_status))))) with check ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = auth.uid()) AND (p.role = 'founder_owner'::mw_app_role) AND (p.account_status = 'active'::mw_account_status)))));
create policy mw_live_session_required on public.founder_ai_authorizations as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_ai_authorizations to authenticated;
create policy mw_live_session_required on public.founder_ai_autonomy_config as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
create policy mw_live_session_required on public.founder_ai_autonomy_cycles as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
create policy founder_owner_all on public.founder_ai_collaboration_projects as PERMISSIVE for ALL to authenticated using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = auth.uid()) AND (p.role = 'founder_owner'::mw_app_role) AND (p.account_status = 'active'::mw_account_status))))) with check ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = auth.uid()) AND (p.role = 'founder_owner'::mw_app_role) AND (p.account_status = 'active'::mw_account_status)))));
create policy mw_live_session_required on public.founder_ai_collaboration_projects as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_ai_collaboration_projects to authenticated;
CREATE TRIGGER mw_execution_retry_guard AFTER UPDATE ON public.founder_ai_execution_jobs FOR EACH ROW EXECUTE FUNCTION private.mw_execution_retry_guard();
create policy mw_live_session_required on public.founder_ai_execution_jobs as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
CREATE TRIGGER mw_audit_founder_ai_objectives AFTER INSERT OR DELETE OR UPDATE ON public.founder_ai_objectives FOR EACH ROW EXECUTE FUNCTION private.mw_audit_founder_os_change();
create policy mw_founder_ai_objectives_all on public.founder_ai_objectives as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_live_session_required on public.founder_ai_objectives as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_ai_objectives to authenticated;
create policy founder_owner_all on public.founder_ai_presentations as PERMISSIVE for ALL to authenticated using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = auth.uid()) AND (p.role = 'founder_owner'::mw_app_role) AND (p.account_status = 'active'::mw_account_status))))) with check ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = auth.uid()) AND (p.role = 'founder_owner'::mw_app_role) AND (p.account_status = 'active'::mw_account_status)))));
create policy mw_live_session_required on public.founder_ai_presentations as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_ai_presentations to authenticated;
create policy founder_owner_all on public.founder_ai_project_members as PERMISSIVE for ALL to authenticated using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = auth.uid()) AND (p.role = 'founder_owner'::mw_app_role) AND (p.account_status = 'active'::mw_account_status))))) with check ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = auth.uid()) AND (p.role = 'founder_owner'::mw_app_role) AND (p.account_status = 'active'::mw_account_status)))));
create policy mw_live_session_required on public.founder_ai_project_members as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_ai_project_members to authenticated;
CREATE TRIGGER mw_audit_founder_ai_runs AFTER INSERT OR DELETE OR UPDATE ON public.founder_ai_runs FOR EACH ROW EXECUTE FUNCTION private.mw_audit_founder_os_change();
create policy mw_founder_all_founder_ai_runs on public.founder_ai_runs as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_founder_modify_ai_runs on public.founder_ai_runs as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_founder_select_ai_runs on public.founder_ai_runs as PERMISSIVE for SELECT to authenticated using (private.mw_is_founder());
create policy mw_live_session_required on public.founder_ai_runs as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_ai_runs to authenticated;
CREATE TRIGGER mw_audit_founder_ai_tasks AFTER INSERT OR DELETE OR UPDATE ON public.founder_ai_tasks FOR EACH ROW EXECUTE FUNCTION private.mw_audit_founder_os_change();
CREATE TRIGGER mw_notify_autonomy_evidence_block AFTER UPDATE ON public.founder_ai_tasks FOR EACH ROW EXECUTE FUNCTION private.mw_notify_autonomy_evidence_block();
create policy mw_founder_modify_ai_tasks on public.founder_ai_tasks as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_founder_select_founder_ai_tasks on public.founder_ai_tasks as PERMISSIVE for SELECT to authenticated using (private.mw_is_founder());
create policy mw_live_session_required on public.founder_ai_tasks as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_ai_tasks to authenticated;
create policy founder_owner_all on public.founder_ai_work_events as PERMISSIVE for ALL to authenticated using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = auth.uid()) AND (p.role = 'founder_owner'::mw_app_role) AND (p.account_status = 'active'::mw_account_status))))) with check ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = auth.uid()) AND (p.role = 'founder_owner'::mw_app_role) AND (p.account_status = 'active'::mw_account_status)))));
create policy mw_live_session_required on public.founder_ai_work_events as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_ai_work_events to authenticated;
CREATE TRIGGER mw_audit_founder_approvals AFTER INSERT OR DELETE OR UPDATE ON public.founder_approvals FOR EACH ROW EXECUTE FUNCTION private.mw_audit_founder_os_change();
create policy mw_founder_modify_approvals on public.founder_approvals as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_founder_select_founder_approvals on public.founder_approvals as PERMISSIVE for SELECT to authenticated using (private.mw_is_founder());
create policy mw_live_session_required on public.founder_approvals as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_approvals to authenticated;
CREATE TRIGGER mw_audit_founder_cost_entries AFTER INSERT OR DELETE OR UPDATE ON public.founder_cost_entries FOR EACH ROW EXECUTE FUNCTION private.mw_audit_founder_os_change();
create policy mw_founder_all_founder_cost_entries on public.founder_cost_entries as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_live_session_required on public.founder_cost_entries as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_cost_entries to authenticated;
CREATE TRIGGER mw_audit_founder_crm_leads AFTER INSERT OR DELETE OR UPDATE ON public.founder_crm_leads FOR EACH ROW EXECUTE FUNCTION private.mw_audit_founder_os_change();
create policy mw_founder_modify_crm on public.founder_crm_leads as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_founder_select_founder_crm_leads on public.founder_crm_leads as PERMISSIVE for SELECT to authenticated using (private.mw_is_founder());
create policy mw_live_session_required on public.founder_crm_leads as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_crm_leads to authenticated;
CREATE TRIGGER mw_audit_founder_department_briefs AFTER INSERT OR DELETE OR UPDATE ON public.founder_department_briefs FOR EACH ROW EXECUTE FUNCTION private.mw_audit_founder_os_change();
create policy mw_founder_department_briefs_all on public.founder_department_briefs as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_live_session_required on public.founder_department_briefs as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_department_briefs to authenticated;
CREATE TRIGGER mw_audit_founder_financial_sources AFTER INSERT OR DELETE OR UPDATE ON public.founder_financial_sources FOR EACH ROW EXECUTE FUNCTION private.mw_audit_founder_os_change();
create policy mw_founder_financial_sources_all on public.founder_financial_sources as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_live_session_required on public.founder_financial_sources as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_financial_sources to authenticated;
CREATE TRIGGER mw_audit_founder_knowledge_proposals AFTER INSERT OR DELETE OR UPDATE ON public.founder_knowledge_proposals FOR EACH ROW EXECUTE FUNCTION private.mw_audit_founder_os_change();
create policy mw_founder_modify_knowledge on public.founder_knowledge_proposals as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_founder_select_founder_knowledge_proposals on public.founder_knowledge_proposals as PERMISSIVE for SELECT to authenticated using (private.mw_is_founder());
create policy mw_live_session_required on public.founder_knowledge_proposals as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_knowledge_proposals to authenticated;
CREATE TRIGGER mw_audit_founder_kpi_snapshots AFTER INSERT OR DELETE OR UPDATE ON public.founder_kpi_snapshots FOR EACH ROW EXECUTE FUNCTION private.mw_audit_founder_os_change();
create policy mw_founder_kpi_snapshots_all on public.founder_kpi_snapshots as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_live_session_required on public.founder_kpi_snapshots as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_kpi_snapshots to authenticated;
CREATE TRIGGER mw_audit_founder_launch_gates AFTER INSERT OR DELETE OR UPDATE ON public.founder_launch_gates FOR EACH ROW EXECUTE FUNCTION private.mw_audit_founder_os_change();
create policy mw_founder_launch_gates_all on public.founder_launch_gates as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_live_session_required on public.founder_launch_gates as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_launch_gates to authenticated;
CREATE TRIGGER mw_audit_founder_marketing_campaigns AFTER INSERT OR DELETE OR UPDATE ON public.founder_marketing_campaigns FOR EACH ROW EXECUTE FUNCTION private.mw_audit_founder_os_change();
create policy mw_founder_modify_campaigns on public.founder_marketing_campaigns as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_founder_select_founder_marketing_campaigns on public.founder_marketing_campaigns as PERMISSIVE for SELECT to authenticated using (private.mw_is_founder());
create policy mw_live_session_required on public.founder_marketing_campaigns as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_marketing_campaigns to authenticated;
CREATE TRIGGER mw_audit_founder_notifications AFTER INSERT OR DELETE OR UPDATE ON public.founder_notifications FOR EACH ROW EXECUTE FUNCTION private.mw_audit_founder_os_change();
create policy mw_founder_notifications_all on public.founder_notifications as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_live_session_required on public.founder_notifications as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_notifications to authenticated;
CREATE TRIGGER mw_audit_founder_partnership_opportunities AFTER INSERT OR DELETE OR UPDATE ON public.founder_partnership_opportunities FOR EACH ROW EXECUTE FUNCTION private.mw_audit_founder_os_change();
create policy mw_founder_partnership_opportunities_all on public.founder_partnership_opportunities as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_live_session_required on public.founder_partnership_opportunities as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_partnership_opportunities to authenticated;
CREATE TRIGGER mw_audit_founder_partnership_proposals AFTER INSERT OR DELETE OR UPDATE ON public.founder_partnership_proposals FOR EACH ROW EXECUTE FUNCTION private.mw_audit_founder_os_change();
create policy mw_founder_partnership_proposals_all on public.founder_partnership_proposals as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_live_session_required on public.founder_partnership_proposals as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_partnership_proposals to authenticated;
CREATE TRIGGER mw_audit_founder_people_roles AFTER INSERT OR DELETE OR UPDATE ON public.founder_people_roles FOR EACH ROW EXECUTE FUNCTION private.mw_audit_founder_os_change();
create policy mw_founder_all_founder_people_roles on public.founder_people_roles as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_live_session_required on public.founder_people_roles as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_people_roles to authenticated;
CREATE TRIGGER mw_audit_founder_program_releases AFTER INSERT OR DELETE OR UPDATE ON public.founder_program_releases FOR EACH ROW EXECUTE FUNCTION private.mw_audit_founder_os_change();
create policy mw_founder_modify_program_releases on public.founder_program_releases as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_founder_select_founder_program_releases on public.founder_program_releases as PERMISSIVE for SELECT to authenticated using (private.mw_is_founder());
create policy mw_live_session_required on public.founder_program_releases as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_program_releases to authenticated;
CREATE TRIGGER mw_audit_founder_risk_register AFTER INSERT OR DELETE OR UPDATE ON public.founder_risk_register FOR EACH ROW EXECUTE FUNCTION private.mw_audit_founder_os_change();
create policy mw_founder_all_founder_risk_register on public.founder_risk_register as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_live_session_required on public.founder_risk_register as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_risk_register to authenticated;
CREATE TRIGGER mw_audit_founder_skool_posts AFTER INSERT OR DELETE OR UPDATE ON public.founder_skool_posts FOR EACH ROW EXECUTE FUNCTION private.mw_audit_founder_os_change();
create policy mw_founder_skool_posts_all on public.founder_skool_posts as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_live_session_required on public.founder_skool_posts as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_skool_posts to authenticated;
CREATE TRIGGER mw_audit_founder_sops AFTER INSERT OR DELETE OR UPDATE ON public.founder_sops FOR EACH ROW EXECUTE FUNCTION private.mw_audit_founder_os_change();
create policy mw_founder_all_founder_sops on public.founder_sops as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_live_session_required on public.founder_sops as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_sops to authenticated;
CREATE TRIGGER mw_audit_founder_support_triage AFTER INSERT OR DELETE OR UPDATE ON public.founder_support_triage FOR EACH ROW EXECUTE FUNCTION private.mw_audit_founder_os_change();
create policy mw_founder_support_triage_all on public.founder_support_triage as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_live_session_required on public.founder_support_triage as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_support_triage to authenticated;
create policy mw_founder_select_founder_web_events on public.founder_web_events as PERMISSIVE for SELECT to authenticated using (private.mw_is_founder());
create policy mw_live_session_required on public.founder_web_events as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_web_events to authenticated;
CREATE TRIGGER mw_audit_founder_website_projects AFTER INSERT OR DELETE OR UPDATE ON public.founder_website_projects FOR EACH ROW EXECUTE FUNCTION private.mw_audit_founder_os_change();
create policy mw_founder_website_projects_all on public.founder_website_projects as PERMISSIVE for ALL to authenticated using (private.mw_is_founder()) with check (private.mw_is_founder());
create policy mw_live_session_required on public.founder_website_projects as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
grant SELECT, INSERT, UPDATE, DELETE on public.founder_website_projects to authenticated;
create policy mw_live_session_required on public.organizations as RESTRICTIVE for ALL to authenticated using (( SELECT mw_current_session_active() AS mw_current_session_active)) with check (( SELECT mw_current_session_active() AS mw_current_session_active));
create policy mw_org_founder_insert on public.organizations as PERMISSIVE for INSERT to authenticated with check (((owner_user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) AND (p.role = 'founder_owner'::mw_app_role) AND (p.account_status = 'active'::mw_account_status))))));
create policy mw_org_founder_select on public.organizations as PERMISSIVE for SELECT to authenticated using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) AND (p.role = 'founder_owner'::mw_app_role) AND (p.account_status = 'active'::mw_account_status)))));
create policy mw_org_founder_update on public.organizations as PERMISSIVE for UPDATE to authenticated using ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) AND (p.role = 'founder_owner'::mw_app_role) AND (p.account_status = 'active'::mw_account_status)))));
