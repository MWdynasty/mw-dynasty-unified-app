create table private.mw_velocity_choices (
  athlete_id uuid primary key references public.athletes(id) on delete cascade
);
alter table private.mw_velocity_choices enable row level security;
revoke all on private.mw_velocity_choices from public, anon, authenticated;

create function public.mw_has_velocity_choice() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from private.mw_velocity_choices where athlete_id=private.mw_companion_owner())
     or exists(select from private.mw_velocity_returns where athlete_id=private.mw_companion_owner())
$$;

create function public.mw_choose_training_mode(p_mode text,p_week integer,p_phase text)
returns text language plpgsql security definer set search_path='' as $$
declare aid uuid:=private.mw_require_companion_access(); rec public.athlete_entry_assessments%rowtype;
begin
 if not public.mw_companion_available() then raise exception 'Pathway unavailable'; end if;
 select * into rec from public.athlete_entry_assessments where athlete_id=aid order by created_at desc,id desc limit 1;
 if p_mode='external_coach' then
   if rec.id is null then raise exception 'Complete Smart Entry before choosing your training.'; end if;
   return public.mw_enter_companion();
 elsif p_mode is distinct from 'independent' then raise exception 'Choose a training mode.'; end if;
 if exists(select from private.mw_companion_enrollments where athlete_id=aid) then
   if rec.id is null then
     -- Older Companion accounts could enroll before completing their first evaluation.
     delete from private.mw_companion_enrollments where athlete_id=aid;
   else
     perform public.mw_return_to_velocity(true,p_week,p_phase,rec.event_group,
       (rec.assessment_data->>'training_age')::integer,(rec.assessment_data->>'continuity')::integer,
       (rec.assessment_data->>'speed_exposure')::integer,(rec.assessment_data->>'recent_race')::integer,
       (rec.assessment_data->>'lifting')::integer,rec.assessment_data->>'health');
   end if;
 end if;
 insert into private.mw_velocity_choices values(aid) on conflict do nothing;
 return 'independent';
end $$;
revoke all on function public.mw_has_velocity_choice(),public.mw_choose_training_mode(text,integer,text) from public,anon;
grant execute on function public.mw_has_velocity_choice(),public.mw_choose_training_mode(text,integer,text) to authenticated;
