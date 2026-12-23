-- 012: тренажер рұқсатының ауқымы: all – екі бөлім, ru – тек орыс сыныптарына арналған бөлім (сайттың орысша нұсқасы).
alter table public.trainer_access add column if not exists scope text not null default 'all' check (scope in ('all','ru'));

create or replace function public.has_trainer() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_teacher() or exists (select 1 from public.trainer_access where user_id = auth.uid() and scope = 'all');
$$;

create or replace function public.trainer_scope() returns text
language sql stable security definer set search_path = '' as $$
  select case when public.is_teacher() then 'all' else coalesce((select scope from public.trainer_access where user_id = auth.uid()), 'no') end;
$$;

create or replace function public.teacher_set_trainer_scope(p_student uuid, p_scope text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.teaches(p_student) then raise exception 'NOT_ALLOWED'; end if;
  if p_scope = 'no' then
    delete from public.trainer_access where user_id = p_student;
  else
    insert into public.trainer_access (user_id, granted_by, scope) values (p_student, auth.uid(), p_scope)
    on conflict (user_id) do update set scope = excluded.scope;
  end if;
end $$;
revoke all on function public.trainer_scope(), public.teacher_set_trainer_scope(uuid, text) from public, anon;
grant execute on function public.trainer_scope(), public.teacher_set_trainer_scope(uuid, text) to authenticated;
