-- 013: «Оқы. Түсін. Мазмұнда.» тренажерін сату. 1–3-сабақ бәріне ашық, қалғаны – oqy_access кестесінде жолы барларға.
-- Төлемді supabase/functions/oqy-pay тексереді: рұқсатты тек сервер (service_role) не мұғалім береді.
create table if not exists public.oqy_access (
  user_id    uuid primary key references auth.users on delete cascade,
  source     text not null default 'teacher' check (source in ('legacy','paid','teacher')),
  granted_by uuid references public.teachers(user_id) on delete set null,
  granted_at timestamptz not null default now()
);
create index if not exists oqy_access_granted_by on public.oqy_access (granted_by);
alter table public.oqy_access enable row level security;
drop policy if exists oqy_access_read on public.oqy_access;
create policy oqy_access_read on public.oqy_access for select to authenticated
  using (user_id = (select auth.uid()) or public.teaches(user_id));
revoke all on public.oqy_access from public, anon, authenticated;
grant select on public.oqy_access to authenticated;

create table if not exists public.oqy_orders (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users on delete cascade,
  amount      integer not null check (amount > 0),
  status      text not null default 'new' check (status in ('new','paid','closed')),
  link_code   text unique,
  link_url    text,
  payment_ref text,
  created_at  timestamptz not null default now(),
  paid_at     timestamptz
);
create index if not exists oqy_orders_user on public.oqy_orders (user_id);
create unique index if not exists oqy_orders_one_new on public.oqy_orders (user_id) where status = 'new';
alter table public.oqy_orders enable row level security;
drop policy if exists oqy_orders_read on public.oqy_orders;
create policy oqy_orders_read on public.oqy_orders for select to authenticated
  using (user_id = (select auth.uid()) or public.teaches(user_id));
revoke all on public.oqy_orders from public, anon, authenticated;
grant select on public.oqy_orders to authenticated;

create or replace function public.has_oqy() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_teacher() or exists (select 1 from public.oqy_access where user_id = auth.uid());
$$;
create or replace function public.teacher_set_oqy(p_student uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.teaches(p_student) then raise exception 'NOT_ALLOWED'; end if;
  if p_on then
    insert into public.oqy_access (user_id, granted_by) values (p_student, auth.uid()) on conflict do nothing;
  else
    delete from public.oqy_access where user_id = p_student;
  end if;
end $$;
-- Төлем расталды: тапсырыс пен рұқсат бір транзакцияда жазылады
create or replace function public.oqy_mark_paid(p_order uuid, p_ref text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid;
begin
  update public.oqy_orders set status = 'paid', payment_ref = coalesce(p_ref, payment_ref), paid_at = coalesce(paid_at, now())
   where id = p_order returning user_id into u;
  if u is null then raise exception 'NO_ORDER'; end if;
  insert into public.oqy_access (user_id, source) values (u, 'paid') on conflict do nothing;
end $$;
revoke all on function public.has_oqy(), public.teacher_set_oqy(uuid, boolean), public.oqy_mark_paid(uuid, text) from public, anon, authenticated;
grant execute on function public.has_oqy(), public.teacher_set_oqy(uuid, boolean) to authenticated;
grant execute on function public.oqy_mark_paid(uuid, text) to service_role;
grant select, insert, update on public.oqy_orders to service_role;
grant select on public.oqy_access to service_role;

-- 2–3-сынып оқушылары да өздігінен тіркеле алады (бұрын 4-сыныптан басталатын)
insert into public.classes (code, name, teacher_id)
select v.code, v.name, (select teacher_id from public.classes where code = 'OPEN04')
from (values ('OPEN02','2-сынып (еркін тіркелу)'), ('OPEN03','3-сынып (еркін тіркелу)')) v(code, name)
on conflict (code) do nothing;

-- Сатылымға дейін тренажермен оқып жүргендерге бәрі ашық қалады
insert into public.oqy_access (user_id, source)
select s.user_id, 'legacy' from public.students s join public.classes c on c.id = s.class_id where c.code = 'OQY24K'
union
select a.user_id, 'legacy' from public.attempts a where a.bank_id like 'oqy-%'
on conflict do nothing;
