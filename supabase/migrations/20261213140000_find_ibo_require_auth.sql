-- find_ibo looks up a person by email or IBO number and returns their user id.
-- The original function body is not in this repository. This migration does not
-- replace that lookup and does not change customer rows.
--
-- Anonymous (logged-out) callers must not be able to run it. When the live
-- signature is find_ibo(lookup text), the existing function is renamed and
-- wrapped so auth.uid() has to be set. Run this in the Supabase SQL editor
-- on the dev project and on production. If the notice says the function was
-- not found, the lookup still lives only in the dashboard — run this file
-- again after confirming public.find_ibo exists.

do $$
declare
  fn oid;
  result_type text;
  r record;
begin
  for r in
    select pg_get_function_identity_arguments(p.oid) as args
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'find_ibo'
  loop
    execute format('revoke all on function public.find_ibo(%s) from public, anon', r.args);
    execute format('grant execute on function public.find_ibo(%s) to authenticated', r.args);
  end loop;

  if exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'find_ibo_lookup_impl'
  ) then
    execute 'revoke all on function public.find_ibo_lookup_impl(lookup text) from public, anon, authenticated';
    return;
  end if;

  select p.oid, pg_get_function_result(p.oid)
    into fn, result_type
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'find_ibo'
    and pg_get_function_identity_arguments(p.oid) = 'lookup text';

  if fn is null then
    raise notice 'find_ibo(lookup text) was not found. Anonymous execute was revoked on any other overload. Confirm the function in the Supabase dashboard.';
    return;
  end if;

  if result_type !~ '^[a-zA-Z0-9_ ]+$' or result_type ilike '%setof%' or result_type ilike '%table%' then
    raise notice 'find_ibo(lookup text) returns %, so it was not wrapped. Anonymous execute is revoked.', result_type;
    return;
  end if;

  execute 'alter function public.find_ibo(lookup text) rename to find_ibo_lookup_impl';
  execute format($fmt$
    create function public.find_ibo(lookup text)
    returns %s
    language plpgsql
    stable
    security definer
    set search_path = public
    as $body$
    begin
      if auth.uid() is null then
        raise exception 'not_authenticated';
      end if;
      return public.find_ibo_lookup_impl(lookup);
    end;
    $body$
  $fmt$, result_type);

  execute 'revoke all on function public.find_ibo(lookup text) from public, anon';
  execute 'grant execute on function public.find_ibo(lookup text) to authenticated';
  execute 'revoke all on function public.find_ibo_lookup_impl(lookup text) from public, anon, authenticated';
end $$;
