create or replace function public.mw_activate_club_owner(p_club_id uuid)
returns boolean language plpgsql security definer set search_path to '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if not exists (select 1 from public.mw_clubs where id=p_club_id and created_by=auth.uid()) then
    return false;
  end if;
  update public.mw_club_staff set status='active', role=case when role='assistant_coach' then 'club_owner' else role end, accepted_at=coalesce(accepted_at,now())
    where club_id=p_club_id and user_id=auth.uid();
  if not found then
    insert into public.mw_club_staff(club_id,user_id,role,status,invited_by,accepted_at) values(p_club_id,auth.uid(),'club_owner','active',auth.uid(),now());
  end if;
  return true;
end; $$;
revoke all on function public.mw_activate_club_owner(uuid) from public;
grant execute on function public.mw_activate_club_owner(uuid) to authenticated;
