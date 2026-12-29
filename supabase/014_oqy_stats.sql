-- 014: «Оқы. Түсін. Мазмұнда.» санауышы (2026-12-29)
-- oqy_events: бет ашылды / сабақ басталды / сабақ бітті, тіркелмегендер де. lesson = 0 – курс беті.
-- Бір келуші бір сабақтың бір оқиғасын тәулігіне бір рет қана жазады. Жеке дерек жоқ: visitor – құрылғыдағы кездейсоқ код.

create table if not exists public.oqy_events (
  id      bigserial primary key,
  at      timestamptz not null default now(),
  day     date not null default (now() at time zone 'Asia/Almaty')::date,
  visitor text not null check (visitor ~ '^[A-Za-z0-9]{12,32}$'),
  event   text not null check (event in ('view', 'start', 'finish')),
  lesson  smallint not null check (lesson between 0 and 200),
  src     text not null default 'other' check (src in ('threads', 'instagram', 'whatsapp', 'search', 'direct', 'site', 'other')),
  signed  boolean not null default false
);
create unique index if not exists oqy_events_once on public.oqy_events (visitor, event, lesson, day);
create index if not exists oqy_events_at_idx on public.oqy_events (at);
alter table public.oqy_events enable row level security;
revoke all on public.oqy_events from anon, authenticated;
grant select on public.oqy_events to authenticated;

-- Сайт (тіркелусіз келуші) тек осы функция арқылы жаза алады
create or replace function public.oqy_track(p_visitor text, p_event text, p_lesson int default 0, p_src text default 'other', p_signed boolean default false)
returns void language sql security definer set search_path = public as $$
  insert into oqy_events (visitor, event, lesson, src, signed)
  select p_visitor, p_event, p_lesson,
         case when p_src in ('threads', 'instagram', 'whatsapp', 'search', 'direct', 'site') then p_src else 'other' end,
         coalesce(p_signed, false)
  where p_visitor ~ '^[A-Za-z0-9]{12,32}$' and p_event in ('view', 'start', 'finish') and p_lesson between 0 and 200
  on conflict (visitor, event, lesson, day) do nothing;
$$;
revoke all on function public.oqy_track(text, text, int, text, boolean) from public;
grant execute on function public.oqy_track(text, text, int, text, boolean) to anon, authenticated;

drop policy if exists oqy_events_teacher on public.oqy_events;
create policy oqy_events_teacher on public.oqy_events for select using (public.is_teacher());
