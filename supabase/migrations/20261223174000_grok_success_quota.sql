-- Per-user daily Grok quotas.
-- Chat / non-photo reads: 15 successful calls.
-- Photo uploads: 10 successful reads.
-- Failures: 3 per user per day, then further Grok tries stop until the next UTC day.
-- Failed tries do not increment calls or photo_uploads.
--
-- check_grok_quota / record_grok_success / record_grok_failure are service_role only.
-- Redeploy extract-orders, interpret, and smooth-function after this SQL.

alter table public.grok_usage
  add column if not exists photo_uploads integer not null default 0;

alter table public.grok_usage
  add column if not exists failures integer not null default 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'grok_usage_calls_nonnegative'
      and conrelid = 'public.grok_usage'::regclass
  ) then
    alter table public.grok_usage
      add constraint grok_usage_calls_nonnegative check (calls >= 0);
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'grok_usage_photo_uploads_nonnegative'
      and conrelid = 'public.grok_usage'::regclass
  ) then
    alter table public.grok_usage
      add constraint grok_usage_photo_uploads_nonnegative check (photo_uploads >= 0);
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'grok_usage_failures_nonnegative'
      and conrelid = 'public.grok_usage'::regclass
  ) then
    alter table public.grok_usage
      add constraint grok_usage_failures_nonnegative check (failures >= 0);
  end if;
end $$;

create or replace function public.grok_usage_day()
returns date
language sql
stable
as $$
  select (timezone('utc', now()))::date;
$$;

create or replace function public.check_grok_quota(p_user_id uuid, p_kind text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date := public.grok_usage_day();
  v_kind text := lower(coalesce(p_kind, 'chat'));
  r public.grok_usage%rowtype;
begin
  if p_user_id is null then
    raise exception 'missing_user';
  end if;
  if v_kind not in ('chat', 'photo') then
    v_kind := 'chat';
  end if;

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
  if v_kind = 'photo' then
    if coalesce(r.photo_uploads, 0) >= 10 then
      return 'limit';
    end if;
  elsif coalesce(r.calls, 0) >= 15 then
    return 'limit';
  end if;
  return 'ok';
end;
$$;

create or replace function public.record_grok_success(p_user_id uuid, p_kind text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date := public.grok_usage_day();
  v_kind text := lower(coalesce(p_kind, 'chat'));
  n integer;
begin
  if p_user_id is null then
    raise exception 'missing_user';
  end if;
  if v_kind not in ('chat', 'photo') then
    v_kind := 'chat';
  end if;

  insert into public.grok_usage as g (user_id, day, calls, photo_uploads, failures)
  values (
    p_user_id,
    v_day,
    case when v_kind = 'photo' then 0 else 1 end,
    case when v_kind = 'photo' then 1 else 0 end,
    0
  )
  on conflict (user_id, day)
  do update set
    calls = case
      when v_kind = 'photo' then g.calls
      when coalesce(g.failures, 0) >= 3 then g.calls
      when coalesce(g.calls, 0) < 15 then coalesce(g.calls, 0) + 1
      else g.calls
    end,
    photo_uploads = case
      when v_kind <> 'photo' then g.photo_uploads
      when coalesce(g.failures, 0) >= 3 then g.photo_uploads
      when coalesce(g.photo_uploads, 0) < 10 then coalesce(g.photo_uploads, 0) + 1
      else g.photo_uploads
    end
  returning case when v_kind = 'photo' then photo_uploads else calls end into n;

  return n is not null;
end;
$$;

create or replace function public.record_grok_failure(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date := public.grok_usage_day();
  n integer;
begin
  if p_user_id is null then
    raise exception 'missing_user';
  end if;

  insert into public.grok_usage as g (user_id, day, calls, photo_uploads, failures)
  values (p_user_id, v_day, 0, 0, 1)
  on conflict (user_id, day)
  do update set failures = coalesce(g.failures, 0) + 1
  returning failures into n;

  return coalesce(n, 1);
end;
$$;

-- Old functions increment before the Grok call. After this change, consume_grok_call
-- only checks the chat quota so a leftover deploy cannot charge a failed try.
create or replace function public.consume_grok_call(p_user_id uuid, p_limit integer default 15)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_limit is null or p_limit < 1 then
    p_limit := 15;
  end if;
  return public.check_grok_quota(p_user_id, 'chat') = 'ok';
end;
$$;

revoke all on function public.grok_usage_day() from public, anon, authenticated;
revoke all on function public.check_grok_quota(uuid, text) from public, anon, authenticated;
revoke all on function public.record_grok_success(uuid, text) from public, anon, authenticated;
revoke all on function public.record_grok_failure(uuid) from public, anon, authenticated;
revoke all on function public.consume_grok_call(uuid, integer) from public, anon, authenticated;

grant execute on function public.grok_usage_day() to service_role;
grant execute on function public.check_grok_quota(uuid, text) to service_role;
grant execute on function public.record_grok_success(uuid, text) to service_role;
grant execute on function public.record_grok_failure(uuid) to service_role;
grant execute on function public.consume_grok_call(uuid, integer) to service_role;

revoke all on table public.grok_usage from public, anon, authenticated;
