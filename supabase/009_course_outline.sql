-- 009: Видеокурстың сабақтар тізімі бәріне ашық (тіркелмегендерге де): тек реті мен атауы.
-- Видео сілтемесі, тест, кілт пен талдау бұрынғыдай тек рұқсаты бар оқушыға беріледі.
create or replace function public.course_outline() returns table (n smallint, title text)
language sql stable security definer set search_path = '' as $$
  select l.n, l.title from public.course_lessons l where l.published order by l.n;
$$;
revoke all on function public.course_outline() from public;
grant execute on function public.course_outline() to anon, authenticated;
