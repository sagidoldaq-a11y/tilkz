-- 007: Тегін тест статистикасы (2026-12-20)
-- 1) diag_events: бетті ашу / тестті бастау / аяқтау. Бір келуші бір оқиғаны тәулігіне бір рет қана жазады.
-- 2) Мұғалім кабинеті тегін тест нәтижелерін (diag_results) және WhatsApp лидтерін (wa_leads) оқи алады.

create table if not exists public.diag_events (
  id      bigserial primary key,
  at      timestamptz not null default now(),
  day     date not null default (now() at time zone 'Asia/Almaty')::date,
  visitor text not null check (visitor ~ '^[A-Za-z0-9]{12,32}$'),
  event   text not null check (event in ('view', 'start', 'finish')),
  grade   int check (grade between 4 and 7),
  from_wa boolean not null default false
);
create unique index if not exists diag_events_once on public.diag_events (visitor, event, day);
create index if not exists diag_events_at_idx on public.diag_events (at);
alter table public.diag_events enable row level security;

-- Сайт (тіркелусіз келуші) тек осы функция арқылы жаза алады
create or replace function public.diag_track(p_visitor text, p_event text, p_grade int default null, p_wa boolean default false)
returns void language sql security definer set search_path = public as $$
  insert into diag_events (visitor, event, grade, from_wa)
  select p_visitor, p_event, case when p_grade between 4 and 7 then p_grade end, coalesce(p_wa, false)
  where p_visitor ~ '^[A-Za-z0-9]{12,32}$' and p_event in ('view', 'start', 'finish')
  on conflict (visitor, event, day) do nothing;
$$;
revoke all on function public.diag_track(text, text, int, boolean) from public;
grant execute on function public.diag_track(text, text, int, boolean) to anon, authenticated;

drop policy if exists diag_events_teacher on public.diag_events;
create policy diag_events_teacher on public.diag_events for select using (public.is_teacher());
drop policy if exists diag_results_teacher on public.diag_results;
create policy diag_results_teacher on public.diag_results for select using (public.is_teacher());
drop policy if exists wa_leads_teacher on public.wa_leads;
create policy wa_leads_teacher on public.wa_leads for select using (public.is_teacher());
