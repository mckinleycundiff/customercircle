-- One daily Grok budget shared by extract-orders, interpret, and smooth-function.
-- consume_grok_call locks the caller's row and increments only while under the cap,
-- so parallel requests cannot each read a stale count and all call xAI.
-- Callable by the service role only. The edge functions verify the user JWT first.
--
-- Redeploy extract-orders, interpret, and smooth-function after this SQL.
-- Until both the SQL and the redeploy are live, the old functions can still
-- ignore quota errors and count a whole screenshot as one call.

create table if not exists public.grok_usage (
  user_id uuid not null,
  day text not null,
  calls integer not null default 0,
  primary key (user_id, day)
);

-- Old check-then-upsert could insert more than one row per user per day.
-- Keep the highest counter. This table is usage metering, not customer data.
delete from public.grok_usage g
where g.ctid <> (
  select keep.ctid
  from public.grok_usage keep
  where keep.user_id = g.user_id
    and keep.day = g.day
  order by keep.calls desc nulls last, keep.ctid
  limit 1
);

do $$
begin
  if not exists (
    select 1
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'grok_usage'
      and c.contype in ('p', 'u')
      and (
        select array_agg(a.attname::text order by k.ord)
        from unnest(c.conkey) with ordinality as k(attnum, ord)
        join pg_attribute a on a.attrelid = t.oid and a.attnum = k.attnum
      ) = array['user_id', 'day']::text[]
  ) then
    create unique index grok_usage_user_day_uidx on public.grok_usage (user_id, day);
  end if;
end $$;

alter table public.grok_usage enable row level security;

do $$
declare
  pol record;
begin
  for pol in
    select policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = 'grok_usage'
  loop
    execute format('drop policy %I on public.grok_usage', pol.policyname);
  end loop;
end $$;

revoke all on table public.grok_usage from public, anon, authenticated;

create or replace function public.consume_grok_call(p_user_id uuid, p_limit integer default 15)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
  v_day text := to_char((now() at time zone 'utc'), 'YYYY-MM-DD');
begin
  if p_user_id is null then
    raise exception 'missing_user';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 15 then
    p_limit := 15;
  end if;

  insert into public.grok_usage as g (user_id, day, calls)
  values (p_user_id, v_day, 1)
  on conflict (user_id, day)
  do update set calls = coalesce(g.calls, 0) + 1
  where coalesce(g.calls, 0) < p_limit
  returning calls into n;

  return n is not null;
end;
$$;

revoke all on function public.consume_grok_call(uuid, integer) from public, anon, authenticated;
grant execute on function public.consume_grok_call(uuid, integer) to service_role;
