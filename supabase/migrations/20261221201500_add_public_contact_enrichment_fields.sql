alter table public.founder_crm_leads
  add column if not exists contact_phone text,
  add column if not exists contact_kind text not null default 'unverified'
    check (contact_kind in ('direct_email','direct_phone','organization_email','organization_phone','contact_form','unverified')),
  add column if not exists contact_source_url text,
  add column if not exists contact_verified_at timestamptz;

alter table public.founder_prospect_candidates
  add column if not exists public_phone text,
  add column if not exists contact_kind text not null default 'unverified'
    check (contact_kind in ('direct_email','direct_phone','organization_email','organization_phone','contact_form','unverified')),
  add column if not exists contact_source_url text,
  add column if not exists contact_verified_at timestamptz;
