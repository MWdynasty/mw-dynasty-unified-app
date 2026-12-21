-- Distinguish complimentary Founder-approved pilot access from paid membership states.
alter table public.coach_access_applications
  drop constraint if exists coach_access_applications_payment_status_check;

alter table public.coach_access_applications
  add constraint coach_access_applications_payment_status_check
  check (payment_status = any (array['not_ready','ready','checkout_started','paid','failed','refunded','not_required']::text[]));
