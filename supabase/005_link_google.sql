-- 005: Google арқылы кірген оқушының аккаунтын бұрынғы (логин/нөмір) аккаунтына қосу немесе оқушы профилін толтыру.
-- Себебі: оқушы бір құрылғыда логинмен, екіншісінде «Google арқылы кіру» батырмасымен кірсе, бөлек аккаунт ашылып,
-- нәтижелері екіге бөлінеді. Енді профилі жоқ Google аккаунты nzm-bil бетінде:
--   1) бұрынғы аккаунтына қосылады (start_account_link → логин+құпиясөзбен кіру → finish_account_link), не
--   2) жаңа оқушы ретінде профилін толтырады (complete_student_profile).

-- Қосу сұранысы: Google аккаунтының сессиясы ғана жасай алады, ал аяқтау бұрынғы аккаунттың құпиясөзімен кіргенде ғана мүмкін.
create table if not exists public.link_requests (
  token      uuid primary key default gen_random_uuid(),
  source_id  uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.link_requests enable row level security;   -- саясат жоқ: тек төмендегі функциялар арқылы
revoke all on public.link_requests from anon, authenticated;

-- Профилі жоқ, тек сыртқы провайдер (Google) арқылы кіретін аккаунт
create or replace function public.is_bare_oauth_user(p_uid uuid) returns boolean
language sql stable security definer set search_path = public, auth as $$
  select not exists (select 1 from public.students where user_id = p_uid)
     and not exists (select 1 from public.teachers where user_id = p_uid)
     and not exists (select 1 from auth.identities where user_id = p_uid and provider = 'email')
     and exists (select 1 from auth.identities where user_id = p_uid);
$$;
revoke all on function public.is_bare_oauth_user(uuid) from public, anon, authenticated;

create or replace function public.start_account_link() returns uuid
language plpgsql security definer set search_path = public, auth as $$
declare
  uid uuid := auth.uid();
  t   uuid;
begin
  if uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not public.is_bare_oauth_user(uid) then raise exception 'NOT_LINKABLE'; end if;
  delete from public.link_requests where source_id = uid or created_at < now() - interval '1 hour';
  insert into public.link_requests (source_id) values (uid) returning token into t;
  return t;
end $$;

-- Бұрынғы аккаунтпен кірген сессия шақырады: Google аккаунтының нәтижелері мен Google кіруі осы аккаунтқа көшеді,
-- бос қалған Google аккаунты өшіріледі. Қайтарады: көшірілген әрекеттер саны.
create or replace function public.finish_account_link(p_token uuid) returns integer
language plpgsql security definer set search_path = public, auth as $$
declare
  uid uuid := auth.uid();
  src uuid;
  n   integer;
begin
  if uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  delete from public.link_requests
   where token = p_token and created_at > now() - interval '15 minutes'
  returning source_id into src;
  if src is null then raise exception 'LINK_EXPIRED'; end if;
  if src = uid then raise exception 'SAME_ACCOUNT'; end if;
  if not exists (select 1 from public.students where user_id = uid) then raise exception 'TARGET_NOT_STUDENT'; end if;
  if not public.is_bare_oauth_user(src) then raise exception 'NOT_LINKABLE'; end if;

  update public.attempts set user_id = uid where user_id = src;
  get diagnostics n = row_count;
  update public.answers set user_id = uid where user_id = src;
  update auth.identities set user_id = uid, updated_at = now() where user_id = src;
  delete from auth.users where id = src;
  return n;
end $$;

-- Google арқылы кірген жаңа оқушы: профиль ашық сыныпқа (OPEN04…OPEN11) жазылады, логин – оқушының нөмірі
create or replace function public.complete_student_profile(p_first_name text, p_last_name text, p_grade integer,
                                                           p_phone text, p_parent_phone text) returns void
language plpgsql security definer set search_path = public, auth as $$
declare
  uid uuid := auth.uid();
  cid uuid;
begin
  if uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not public.is_bare_oauth_user(uid) then raise exception 'NOT_LINKABLE'; end if;
  if coalesce(trim(p_first_name), '') = '' or coalesce(trim(p_last_name), '') = '' then raise exception 'EMPTY'; end if;
  if coalesce(p_phone, '') !~ '^7[0-9]{10}$' then raise exception 'BAD_PHONE'; end if;
  if coalesce(p_parent_phone, '') !~ '^7[0-9]{10}$' then raise exception 'BAD_PARENT_PHONE'; end if;
  select id into cid from public.classes where code = 'OPEN' || lpad(p_grade::text, 2, '0') and active;
  if cid is null then raise exception 'INVALID_GRADE'; end if;
  if exists (select 1 from public.students where login = p_phone) then raise exception 'LOGIN_TAKEN'; end if;
  insert into public.students (user_id, class_id, login, first_name, last_name, grade, phone, parent_phone, consent_at)
  values (uid, cid, p_phone, left(trim(p_first_name), 60), left(trim(p_last_name), 60), p_grade, p_phone, p_parent_phone, now());
end $$;

revoke all on function public.start_account_link() from public, anon;
revoke all on function public.finish_account_link(uuid) from public, anon;
revoke all on function public.complete_student_profile(text, text, integer, text, text) from public, anon;
grant execute on function public.start_account_link() to authenticated;
grant execute on function public.finish_account_link(uuid) to authenticated;
grant execute on function public.complete_student_profile(text, text, integer, text, text) to authenticated;
