-- WhatsApp-бот: лидтер, тегін тест нәтижелері, журнал (Supabase-ке MCP арқылы қолданылды, 2026-12-20)
create table public.wa_leads (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,
  token text not null unique,
  profile_name text,
  first_msg text,
  created_at timestamptz not null default now(),
  last_in_at timestamptz not null default now(),
  greeted_at timestamptz,
  reminded_at timestamptz
);
create table public.diag_results (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  token text,
  lead_id uuid references public.wa_leads(id) on delete set null,
  child_name text,
  grade int,
  answers jsonb not null,
  score int not null,
  created_at timestamptz not null default now(),
  analysis_sent_at timestamptz
);
create index diag_results_lead_idx on public.diag_results(lead_id);
create table public.wa_log (
  id bigserial primary key, at timestamptz not null default now(),
  phone text, direction text, kind text, body text, ok boolean, info text
);
create table public.bot_config (key text primary key, value text not null);
alter table public.wa_leads enable row level security;
alter table public.diag_results enable row level security;
alter table public.wa_log enable row level security;
alter table public.bot_config enable row level security;
-- bot_config.webhook_key: кездейсоқ кілт, webhook URL-да ?k= ретінде қолданылады
create extension if not exists pg_net;
create extension if not exists pg_cron;
