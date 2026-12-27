-- CustomerCircle security fixes for findings 1, 2, 3, 6, and 7.
-- Finding 4 (Auth password / signup) is dashboard-only.
-- Finding 5 (demo password in git history) is out of scope for this file.
-- Apply on the development project, then redeploy extract-orders, interpret,
-- and smooth-function.

-- ---------------------------------------------------------------------------
-- 1. Saved chat: reject or clean content the app did not produce
-- ---------------------------------------------------------------------------

create or replace function public.sanitize_chat_content(p_role text, p_content text)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  v_role text := lower(coalesce(p_role, ''));
  v text := coalesce(p_content, '');
  v_plain text;
begin
  if length(v) > 20000 then
    v := left(v, 20000);
  end if;

  -- Drop tags that can run script even if a later renderer mishandles HTML.
  v := regexp_replace(v, '<\s*(script|iframe|object|embed|link|meta|style|svg|math|form|input|textarea|button)[^>]*>.*?<\s*/\s*\1\s*>', '', 'gi');
  v := regexp_replace(v, '<\s*(script|iframe|object|embed|link|meta|style|svg|math|form|input|textarea|button)[^>]*/?\s*>', '', 'gi');
  v := regexp_replace(v, '\son[a-z]+\s*=\s*("[^"]*"|''[^'']*''|[^\s>]+)', '', 'gi');
  v := regexp_replace(v, 'javascript\s*:', '', 'gi');

  -- Rewrite the app's old who-link markup to a data attribute.
  v := regexp_replace(
    v,
    $re$<a\s+class="who"\s+href="#"\s+onclick="event\.preventDefault\(\);openCard\('([0-9a-fA-F-]{8,36})'\)">$re$,
    $rep$<a class="who" href="#" data-open-card="\1">$rep$,
    'gi'
  );

  if v_role = 'user' then
    v_plain := regexp_replace(v, '<[^>]*>', '', 'g');
    v_plain := replace(replace(replace(replace(replace(v_plain, '&nbsp;', ' '), '&amp;', '&'), '&lt;', '<'), '&gt;', '>'), '&quot;', '"');
    return v_plain;
  end if;

  -- Assistant rows may keep only strong, br, and who links the app emits.
  v := regexp_replace(v, '<(?!/?strong\b|br\s*/?|a\s+class="who"\s+href="#"\s+data-open-card="[0-9a-fA-F-]{8,36}"|/a\b)[^>]*>', '', 'gi');
  return v;
end;
$$;

create or replace function public.chat_messages_sanitize()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.role is null or new.role not in ('user', 'assistant') then
    raise exception 'invalid_chat_role';
  end if;
  if new.user_id is distinct from auth.uid() and auth.uid() is not null then
    raise exception 'chat_user_mismatch';
  end if;
  new.content := public.sanitize_chat_content(new.role, new.content);
  if new.content is null or btrim(new.content) = '' then
    raise exception 'empty_chat_content';
  end if;
  return new;
end;
$$;

drop trigger if exists chat_messages_sanitize on public.chat_messages;
create trigger chat_messages_sanitize
before insert or update of role, content, user_id
on public.chat_messages
for each row
execute function public.chat_messages_sanitize();

-- Existing rows: clean in place. Counts only are reported elsewhere.
update public.chat_messages
set content = public.sanitize_chat_content(role, content)
where content is distinct from public.sanitize_chat_content(role, content);

drop policy if exists "Users can manage own chat messages" on public.chat_messages;
drop policy if exists chat_messages_select_own on public.chat_messages;
drop policy if exists chat_messages_insert_own on public.chat_messages;
drop policy if exists chat_messages_delete_own on public.chat_messages;

create policy chat_messages_select_own
on public.chat_messages
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy chat_messages_insert_own
on public.chat_messages
for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy chat_messages_delete_own
on public.chat_messages
for delete
to authenticated
using ((select auth.uid()) = user_id);

revoke update on table public.chat_messages from anon, authenticated;

revoke all on function public.sanitize_chat_content(text, text) from public, anon, authenticated;
revoke all on function public.chat_messages_sanitize() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Grok daily limit: reserve a credit before the call
-- ---------------------------------------------------------------------------

create table if not exists public.grok_reservations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('chat', 'photo')),
  created_at timestamptz not null default now()
);

create index if not exists grok_reservations_user_created_idx
  on public.grok_reservations (user_id, created_at);

alter table public.grok_reservations enable row level security;
revoke all on table public.grok_reservations from public, anon, authenticated;
grant select, insert, update, delete on table public.grok_reservations to service_role;

create or replace function public.grok_usage_day()
returns date
language sql
stable
set search_path = public
as $$
  select (timezone('utc', now()))::date;
$$;

create or replace function public.reserve_grok_credit(p_user_id uuid, p_kind text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date := public.grok_usage_day();
  v_kind text := lower(coalesce(p_kind, 'chat'));
  v_limit integer;
  v_done integer;
  v_held integer;
  r public.grok_usage%rowtype;
  v_id uuid;
begin
  if p_user_id is null then
    raise exception 'missing_user';
  end if;
  if v_kind not in ('chat', 'photo') then
    v_kind := 'chat';
  end if;
  v_limit := case when v_kind = 'photo' then 10 else 15 end;

  insert into public.grok_usage as g (user_id, day, calls, photo_uploads, failures)
  values (p_user_id, v_day, 0, 0, 0)
  on conflict (user_id, day) do nothing;

  select * into r
  from public.grok_usage
  where user_id = p_user_id and day = v_day
  for update;

  delete from public.grok_reservations
  where user_id = p_user_id
    and created_at < now() - interval '15 minutes';

  if coalesce(r.failures, 0) >= 3 then
    return jsonb_build_object('status', 'failures');
  end if;

  v_done := case when v_kind = 'photo' then coalesce(r.photo_uploads, 0) else coalesce(r.calls, 0) end;

  select count(*) into v_held
  from public.grok_reservations
  where user_id = p_user_id
    and kind = v_kind
    and created_at >= now() - interval '15 minutes';

  if v_done + v_held >= v_limit then
    return jsonb_build_object('status', 'limit');
  end if;

  insert into public.grok_reservations (user_id, kind)
  values (p_user_id, v_kind)
  returning id into v_id;

  return jsonb_build_object('status', 'ok', 'reservation_id', v_id);
end;
$$;

create or replace function public.finish_grok_credit(p_reservation_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_kind text;
  v_day date := public.grok_usage_day();
  n integer;
begin
  if p_reservation_id is null then
    raise exception 'missing_reservation';
  end if;

  delete from public.grok_reservations
  where id = p_reservation_id
  returning user_id, kind into v_user, v_kind;

  if v_user is null then
    return 0;
  end if;

  insert into public.grok_usage as g (user_id, day, calls, photo_uploads, failures)
  values (
    v_user,
    v_day,
    case when v_kind = 'photo' then 0 else 1 end,
    case when v_kind = 'photo' then 1 else 0 end,
    0
  )
  on conflict (user_id, day)
  do update set
    calls = case when v_kind = 'photo' then g.calls else coalesce(g.calls, 0) + 1 end,
    photo_uploads = case when v_kind = 'photo' then coalesce(g.photo_uploads, 0) + 1 else g.photo_uploads end
  returning case when v_kind = 'photo' then photo_uploads else calls end into n;

  return coalesce(n, 0);
end;
$$;

create or replace function public.release_grok_credit(p_reservation_id uuid, p_failed boolean default true)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_day date := public.grok_usage_day();
  n integer := 0;
begin
  if p_reservation_id is null then
    return 0;
  end if;

  delete from public.grok_reservations
  where id = p_reservation_id
  returning user_id into v_user;

  if v_user is null then
    return 0;
  end if;

  if coalesce(p_failed, true) then
    insert into public.grok_usage as g (user_id, day, calls, photo_uploads, failures)
    values (v_user, v_day, 0, 0, 1)
    on conflict (user_id, day)
    do update set failures = coalesce(g.failures, 0) + 1
    returning failures into n;
  end if;

  return coalesce(n, 0);
end;
$$;

-- Read-only check used by leftover deploys. Counts reserved plus completed
-- credits so a new call is blocked when those together would pass the cap.
create or replace function public.check_grok_quota(p_user_id uuid, p_kind text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date := public.grok_usage_day();
  v_kind text := lower(coalesce(p_kind, 'chat'));
  v_limit integer;
  v_done integer;
  v_held integer;
  r public.grok_usage%rowtype;
begin
  if p_user_id is null then
    raise exception 'missing_user';
  end if;
  if v_kind not in ('chat', 'photo') then
    v_kind := 'chat';
  end if;
  v_limit := case when v_kind = 'photo' then 10 else 15 end;

  insert into public.grok_usage as g (user_id, day, calls, photo_uploads, failures)
  values (p_user_id, v_day, 0, 0, 0)
  on conflict (user_id, day) do nothing;

  select * into r
  from public.grok_usage
  where user_id = p_user_id and day = v_day
  for update;

  if coalesce(r.failures, 0) >= 3 then
    return 'failures';
  end if;

  v_done := case when v_kind = 'photo' then coalesce(r.photo_uploads, 0) else coalesce(r.calls, 0) end;
  select count(*) into v_held
  from public.grok_reservations
  where user_id = p_user_id
    and kind = v_kind
    and created_at >= now() - interval '15 minutes';

  if v_done + v_held >= v_limit then
    return 'limit';
  end if;
  return 'ok';
end;
$$;

revoke all on function public.reserve_grok_credit(uuid, text) from public, anon, authenticated;
revoke all on function public.finish_grok_credit(uuid) from public, anon, authenticated;
revoke all on function public.release_grok_credit(uuid, boolean) from public, anon, authenticated;
revoke all on function public.check_grok_quota(uuid, text) from public, anon, authenticated;
revoke all on function public.record_grok_success(uuid, text) from public, anon, authenticated;
revoke all on function public.record_grok_failure(uuid) from public, anon, authenticated;
revoke all on function public.consume_grok_call(uuid, integer) from public, anon, authenticated;
revoke all on function public.grok_usage_day() from public, anon, authenticated;

grant execute on function public.reserve_grok_credit(uuid, text) to service_role;
grant execute on function public.finish_grok_credit(uuid) to service_role;
grant execute on function public.release_grok_credit(uuid, boolean) to service_role;
grant execute on function public.check_grok_quota(uuid, text) to service_role;
grant execute on function public.record_grok_success(uuid, text) to service_role;
grant execute on function public.record_grok_failure(uuid) to service_role;
grant execute on function public.consume_grok_call(uuid, integer) to service_role;
grant execute on function public.grok_usage_day() to service_role;

-- ---------------------------------------------------------------------------
-- 3. Unique saved IBO numbers
-- ---------------------------------------------------------------------------

update public.profiles
set amway_id = nullif(btrim(amway_id), '')
where amway_id is distinct from nullif(btrim(amway_id), '');

create unique index if not exists profiles_amway_id_unique
  on public.profiles (amway_id)
  where amway_id is not null and amway_id <> '';

create or replace function public.profiles_normalize_amway_id()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.amway_id := nullif(btrim(coalesce(new.amway_id, '')), '');
  return new;
end;
$$;

drop trigger if exists profiles_normalize_amway_id on public.profiles;
create trigger profiles_normalize_amway_id
before insert or update of amway_id
on public.profiles
for each row
execute function public.profiles_normalize_amway_id();

revoke all on function public.profiles_normalize_amway_id() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. Screenshot retention helper (catalog rows older than the read window)
-- ---------------------------------------------------------------------------

create or replace function public.cleanup_old_order_screenshots(p_max_age interval default interval '15 minutes')
returns integer
language plpgsql
security definer
set search_path = public, storage
as $$
declare
  n integer;
begin
  delete from storage.objects
  where bucket_id = 'order-screenshots'
    and created_at < now() - coalesce(p_max_age, interval '15 minutes');
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.cleanup_old_order_screenshots(interval) from public, anon, authenticated;
grant execute on function public.cleanup_old_order_screenshots(interval) to service_role;

do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule(
    'cleanup-old-order-screenshots',
    '*/10 * * * *',
    $cron$select public.cleanup_old_order_screenshots(interval '15 minutes')$cron$
  );
exception
  when others then
    raise notice 'pg_cron schedule skipped: %', sqlerrm;
end $$;

-- ---------------------------------------------------------------------------
-- 7. Account lookup: signed-in, rate-limited, share created on the server
-- ---------------------------------------------------------------------------

create table if not exists public.lookup_rate (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_start timestamptz not null default now(),
  hits integer not null default 0 check (hits >= 0)
);

alter table public.lookup_rate enable row level security;
revoke all on table public.lookup_rate from public, anon, authenticated;
grant select, insert, update, delete on table public.lookup_rate to service_role;

create or replace function public.lookup_rate_allow(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.lookup_rate%rowtype;
begin
  if p_user_id is null then
    return false;
  end if;

  insert into public.lookup_rate as l (user_id, window_start, hits)
  values (p_user_id, now(), 0)
  on conflict (user_id) do nothing;

  select * into r
  from public.lookup_rate
  where user_id = p_user_id
  for update;

  if r.window_start < now() - interval '10 minutes' then
    update public.lookup_rate
    set window_start = now(), hits = 1
    where user_id = p_user_id;
    return true;
  end if;

  if r.hits >= 10 then
    return false;
  end if;

  update public.lookup_rate
  set hits = hits + 1
  where user_id = p_user_id;
  return true;
end;
$$;

create or replace function public.find_ibo_lookup_impl(lookup text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  found uuid;
  n integer;
  needle text := trim(lookup);
begin
  if needle ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    select count(*) into n from auth.users where lower(email) = lower(needle);
    if n <> 1 then
      return null;
    end if;
    select id into found from auth.users where lower(email) = lower(needle);
  else
    select count(*) into n
    from public.profiles
    where amway_id = needle;
    if n <> 1 then
      return null;
    end if;
    select id into found
    from public.profiles
    where amway_id = needle;
  end if;
  return found;
end;
$$;

create or replace function public.find_ibo(lookup text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  if not public.lookup_rate_allow(auth.uid()) then
    return null;
  end if;
  return public.find_ibo_lookup_impl(lookup);
end;
$$;

create or replace function public.create_share(p_lookup text, p_permission text default 'view')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid := auth.uid();
  v_recipient uuid;
  v_perm text := case when p_permission = 'log' then 'log' else 'view' end;
  v_lookup text := trim(coalesce(p_lookup, ''));
begin
  if v_owner is null then
    raise exception 'not_authenticated';
  end if;
  if v_lookup = '' then
    return jsonb_build_object('ok', false);
  end if;
  if not public.lookup_rate_allow(v_owner) then
    return jsonb_build_object('ok', false);
  end if;

  v_recipient := public.find_ibo_lookup_impl(v_lookup);
  if v_recipient is null or v_recipient = v_owner then
    return jsonb_build_object('ok', false);
  end if;

  insert into public.shares (owner_id, recipient_id, scope, permission)
  values (v_owner, v_recipient, 'all', v_perm);

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.lookup_rate_allow(uuid) from public, anon, authenticated;
revoke all on function public.find_ibo_lookup_impl(text) from public, anon, authenticated;
revoke all on function public.find_ibo(text) from public, anon;
revoke all on function public.create_share(text, text) from public, anon;

grant execute on function public.find_ibo(text) to authenticated;
grant execute on function public.create_share(text, text) to authenticated;
grant execute on function public.lookup_rate_allow(uuid) to service_role;

-- Browser share inserts are no longer needed. Keep select/delete for owners.
revoke insert, update on table public.shares from authenticated;
