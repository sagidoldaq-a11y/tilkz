-- 010: Тегін (ашық) сабақ. free = true болса, видео, тест және талдау бәріне ашық, тіркелмегендерге де.
-- Тіркелмеген адамның нәтижесі сақталмайды; кірген оқушыныкі (сатып алмаса да) бұрынғыдай жазылады.
alter table public.course_lessons add column if not exists free boolean not null default false;
update public.course_lessons set free = (n = 1);

create or replace function public.can_open_lesson(p_lesson smallint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.course_lessons
    where n = p_lesson and ((published and (free or public.has_course())) or public.is_teacher()));
$$;

drop policy if exists course_lessons_read on public.course_lessons;
create policy course_lessons_read on public.course_lessons for select to anon, authenticated
  using ((published and (free or (select public.has_course()))) or (select public.is_teacher()));
drop policy if exists course_items_read on public.course_items;
create policy course_items_read on public.course_items for select to anon, authenticated
  using (public.can_open_lesson(lesson_n));
grant select on public.course_lessons, public.course_items to anon;

drop function if exists public.course_outline();
create function public.course_outline() returns table (n smallint, title text, free boolean)
language sql stable security definer set search_path = '' as $$
  select l.n, l.title, l.free from public.course_lessons l where l.published order by l.n;
$$;

-- Ішкі функция: жауаптарды тексеріп, ұпай, кілт, талдауды құрастырады. Браузерден шақырылмайды.
create or replace function public.course_grade(p_lesson smallint, p_choices smallint[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('score', count(*) filter (where p_choices[q.rn] = q.correct), 'total', count(*),
    'items', jsonb_agg(jsonb_build_object('pos', q.pos, 'choice', p_choices[q.rn], 'correct', q.correct,
      'feedback', q.feedback, 'praise', q.praise, 'youtube_id', q.youtube_id) order by q.pos))
    from (select k.*, row_number() over (order by k.pos) rn from public.course_keys k where k.lesson_n = p_lesson) q;
$$;

create or replace function public.course_result(p_lesson smallint) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c smallint[];
begin
  if not public.can_open_lesson(p_lesson) then raise exception 'NO_ACCESS'; end if;
  select a.choices into c from public.course_attempts a
   where a.user_id = auth.uid() and a.lesson_n = p_lesson order by a.id desc limit 1;
  if c is null then return null; end if;
  return public.course_grade(p_lesson, c);
end $$;

create or replace function public.course_submit(p_lesson smallint, p_choices smallint[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
  if not public.can_open_lesson(p_lesson) then raise exception 'NO_ACCESS'; end if;
  r := public.course_grade(p_lesson, p_choices);
  if (r->>'total')::int = 0 or coalesce(array_length(p_choices, 1), 0) <> (r->>'total')::int
     or array_position(p_choices, null) is not null then
    raise exception 'BAD_ANSWERS';
  end if;
  if auth.uid() is not null then
    insert into public.course_attempts (user_id, lesson_n, choices, score, total)
    values (auth.uid(), p_lesson, p_choices, (r->>'score')::smallint, (r->>'total')::smallint);
  end if;
  return r;
end $$;

revoke all on function public.course_grade(smallint, smallint[]) from public, anon, authenticated;
revoke all on function public.course_outline() from public;
grant execute on function public.course_outline(), public.has_course(), public.can_open_lesson(smallint),
  public.course_result(smallint), public.course_submit(smallint, smallint[]) to anon, authenticated;
