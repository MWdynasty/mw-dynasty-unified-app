create or replace function public.mw_founder_sponsor_seat_detail_snapshot()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_founder uuid := private.mw_authenticated_uid();
  v_result jsonb;
begin
  if v_founder is null or not exists (
    select 1
    from public.profiles p
    where p.user_id = v_founder
      and p.role in ('founder_owner'::public.mw_app_role, 'admin'::public.mw_app_role)
      and p.account_status = 'active'::public.mw_account_status
  ) then
    raise exception 'Founder access required' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'generated_at', now(),
    'items', coalesce(jsonb_agg(
      jsonb_build_object(
        'package_id', p.id,
        'seats', coalesce(seat_rows.items, '[]'::jsonb)
      ) order by p.updated_at desc
    ), '[]'::jsonb)
  )
  into v_result
  from public.coach_sponsorship_packages p
  left join lateral (
    select jsonb_agg(
      jsonb_build_object(
        'seat_number', s.seat_number,
        'status', s.status,
        'athlete_name', nullif(trim(concat_ws(' ', ap.first_name, ap.last_name)), ''),
        'athlete_email', s.athlete_email,
        'invited_at', s.invited_at,
        'claimed_at', s.claimed_at,
        'activated_at', s.activated_at,
        'scheduled_end_at', s.scheduled_end_at,
        'ended_at', s.ended_at,
        'updated_at', s.updated_at
      ) order by s.seat_number
    ) items
    from public.coach_sponsor_seats s
    left join public.profiles ap on ap.user_id = s.athlete_user_id
    where s.package_id = p.id
  ) seat_rows on true;

  return coalesce(v_result, jsonb_build_object('generated_at', now(), 'items', '[]'::jsonb));
end;
$function$;

revoke all on function public.mw_founder_sponsor_seat_detail_snapshot() from public;
grant execute on function public.mw_founder_sponsor_seat_detail_snapshot() to authenticated;
