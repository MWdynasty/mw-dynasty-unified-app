-- Preserve validated first-party campaign labels on the account journey.
-- This records attribution context only; Stripe remains the source of truth for cash.
create or replace function public.mw_capture_athlete_campaign_attribution()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_source text := nullif(trim(coalesce(new.raw_user_meta_data->>'campaign_source','')), '');
  v_campaign text := nullif(trim(coalesce(new.raw_user_meta_data->>'campaign_code','')), '');
begin
  if v_source not in ('mw-referral','mw-influencer') or v_campaign !~ '^mw-[a-z0-9]{8,24}$' then
    return new;
  end if;
  update public.onboarding_journeys
  set metadata = coalesce(metadata,'{}'::jsonb) || jsonb_build_object(
    'campaign_source',v_source,'campaign_code',v_campaign
  ), updated_at=now()
  where user_id=new.id and audience='athlete';
  return new;
end;
$$;
drop trigger if exists mw_capture_athlete_campaign_attribution on auth.users;
create trigger mw_capture_athlete_campaign_attribution
after insert on auth.users
for each row execute function public.mw_capture_athlete_campaign_attribution();
