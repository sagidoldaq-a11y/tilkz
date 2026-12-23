-- 011: «НЗМ, БИЛ. Қазақ тілі» тренажеріне рұқсат. 1-нұсқа тіркелгендердің бәріне ашық,
-- қалған нұсқалар тек тренажерді сатып алғандарға (кестеде жолы барларға) және мұғалімге ашылады.
create table if not exists public.trainer_access (
  user_id    uuid primary key references auth.users on delete cascade,
  granted_by uuid references public.teachers(user_id) on delete set null,
  granted_at timestamptz not null default now()
);
create index if not exists trainer_access_granted_by on public.trainer_access (granted_by);
alter table public.trainer_access enable row level security;
drop policy if exists trainer_access_read on public.trainer_access;
create policy trainer_access_read on public.trainer_access for select to authenticated
  using (user_id = (select auth.uid()) or public.teaches(user_id));
revoke all on public.trainer_access from public, anon, authenticated;
grant select on public.trainer_access to authenticated;

create or replace function public.has_trainer() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_teacher() or exists (select 1 from public.trainer_access where user_id = auth.uid());
$$;

-- Мұғалім кабинеті: тренажерді ашу / жабу
create or replace function public.teacher_set_trainer(p_student uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.teaches(p_student) then raise exception 'NOT_ALLOWED'; end if;
  if p_on then
    insert into public.trainer_access (user_id, granted_by) values (p_student, auth.uid()) on conflict do nothing;
  else
    delete from public.trainer_access where user_id = p_student;
  end if;
end $$;
revoke all on function public.has_trainer(), public.teacher_set_trainer(uuid, boolean) from public, anon;
grant execute on function public.has_trainer(), public.teacher_set_trainer(uuid, boolean) to authenticated;

-- Тренажер бұрын сатып алынған топ
insert into public.trainer_access (user_id, granted_by)
select s.user_id, c.teacher_id from public.students s join public.classes c on c.id = s.class_id
where c.code = '10B5C4' on conflict do nothing;
