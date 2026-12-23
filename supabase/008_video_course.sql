-- 008: «НЗМ, БИЛ. Қазақ тілі» видеокурсы. Тек рұқсаты бар (сатып алған) оқушыға ашық.
-- Сабақтардың мазмұны (мәтін, сұрақ, кілт, талдау) осы репозиторийде САҚТАЛМАЙДЫ: репозиторий ашық, мазмұн тек дерекқорда тұрады.
-- Кілт пен талдау кестесін (course_keys) браузер тікелей оқи алмайды: олар тест тапсырылғаннан кейін ғана функция арқылы беріледі.

create table if not exists public.course_access (
  user_id    uuid primary key references auth.users on delete cascade,
  granted_by uuid references public.teachers(user_id) on delete set null,
  granted_at timestamptz not null default now()
);
create index if not exists course_access_granted_by on public.course_access (granted_by);

create table if not exists public.course_lessons (
  n          smallint primary key,
  title      text not null,
  youtube_id text check (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  published  boolean not null default false,
  check (not published or youtube_id is not null)
);

create table if not exists public.course_items (
  lesson_n smallint not null references public.course_lessons(n) on update cascade on delete cascade,
  pos      smallint not null,
  kind     text not null check (kind in ('text','question')),
  html     text not null,
  opts     text[],
  primary key (lesson_n, pos),
  check ((kind = 'question') = (opts is not null))
);

create table if not exists public.course_keys (
  lesson_n   smallint not null,
  pos        smallint not null,
  correct    smallint not null,          -- дұрыс нұсқаның реті, 0-ден
  feedback   text,                       -- талдау, сөзбе-сөз
  praise     text,                       -- дұрыс жауапқа жазылған сөз, сөзбе-сөз
  youtube_id text check (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  primary key (lesson_n, pos),
  foreign key (lesson_n, pos) references public.course_items on update cascade on delete cascade
);

create table if not exists public.course_attempts (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users on delete cascade,
  lesson_n   smallint not null references public.course_lessons(n) on update cascade on delete cascade,
  choices    smallint[] not null,
  score      smallint not null,
  total      smallint not null,
  created_at timestamptz not null default now()
);
create index if not exists course_attempts_user on public.course_attempts (user_id, lesson_n, id desc);
create index if not exists course_attempts_lesson on public.course_attempts (lesson_n);

create or replace function public.has_course() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_teacher() or exists (select 1 from public.course_access where user_id = auth.uid());
$$;

create or replace function public.can_open_lesson(p_lesson smallint) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_course() and exists (
    select 1 from public.course_lessons where n = p_lesson and (published or public.is_teacher()));
$$;

alter table public.course_access   enable row level security;
alter table public.course_lessons  enable row level security;
alter table public.course_items    enable row level security;
alter table public.course_keys     enable row level security;  -- саясат жоқ: тікелей оқуға болмайды
alter table public.course_attempts enable row level security;

drop policy if exists course_access_read on public.course_access;
create policy course_access_read on public.course_access for select to authenticated
  using (user_id = (select auth.uid()) or public.teaches(user_id));
drop policy if exists course_lessons_read on public.course_lessons;
create policy course_lessons_read on public.course_lessons for select to authenticated
  using ((select public.has_course()) and (published or (select public.is_teacher())));
drop policy if exists course_items_read on public.course_items;
create policy course_items_read on public.course_items for select to authenticated
  using (public.can_open_lesson(lesson_n));
drop policy if exists course_attempts_read on public.course_attempts;
create policy course_attempts_read on public.course_attempts for select to authenticated
  using (user_id = (select auth.uid()) or public.teaches(user_id));

revoke all on public.course_access, public.course_lessons, public.course_items, public.course_keys, public.course_attempts from public, anon, authenticated;
grant select on public.course_access, public.course_lessons, public.course_items, public.course_attempts to authenticated;

-- Соңғы тапсырған тесттің нәтижесі: ұпай, дұрыс жауаптар, талдаулар. Тапсырылмаса – null.
create or replace function public.course_result(p_lesson smallint) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a public.course_attempts;
begin
  if not public.can_open_lesson(p_lesson) then raise exception 'NO_ACCESS'; end if;
  select * into a from public.course_attempts
   where user_id = auth.uid() and lesson_n = p_lesson order by id desc limit 1;
  if a.id is null then return null; end if;
  return jsonb_build_object('score', a.score, 'total', a.total, 'items', (
    select jsonb_agg(jsonb_build_object('pos', q.pos, 'choice', a.choices[q.rn], 'correct', q.correct,
             'feedback', q.feedback, 'praise', q.praise, 'youtube_id', q.youtube_id) order by q.pos)
      from (select k.*, row_number() over (order by k.pos) rn from public.course_keys k where k.lesson_n = p_lesson) q));
end $$;

-- Тестті тапсыру: p_choices – сұрақтардың ретімен таңдалған нұсқалар (0-ден). Қайта тапсыруға болады.
create or replace function public.course_submit(p_lesson smallint, p_choices smallint[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s integer; t integer;
begin
  if not public.can_open_lesson(p_lesson) then raise exception 'NO_ACCESS'; end if;
  select count(*), count(*) filter (where p_choices[q.rn] = q.correct) into t, s
    from (select correct, row_number() over (order by pos) rn from public.course_keys where lesson_n = p_lesson) q;
  if t = 0 or coalesce(array_length(p_choices, 1), 0) <> t or array_position(p_choices, null) is not null then
    raise exception 'BAD_ANSWERS';
  end if;
  insert into public.course_attempts (user_id, lesson_n, choices, score, total)
  values (auth.uid(), p_lesson, p_choices, s, t);
  return public.course_result(p_lesson);
end $$;

-- Мұғалім өз оқушысына курсты ашады не жабады
create or replace function public.teacher_set_course(p_student uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.teaches(p_student) then raise exception 'NOT_ALLOWED'; end if;
  if p_on then
    insert into public.course_access (user_id, granted_by) values (p_student, auth.uid()) on conflict do nothing;
  else
    delete from public.course_access where user_id = p_student;
  end if;
end $$;

revoke all on function public.has_course(), public.can_open_lesson(smallint), public.course_result(smallint),
  public.course_submit(smallint, smallint[]), public.teacher_set_course(uuid, boolean) from public, anon;
grant execute on function public.has_course(), public.can_open_lesson(smallint), public.course_result(smallint),
  public.course_submit(smallint, smallint[]), public.teacher_set_course(uuid, boolean) to authenticated;
