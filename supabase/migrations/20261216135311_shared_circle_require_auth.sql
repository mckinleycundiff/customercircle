-- Shared-circle RPCs are for a signed-in recipient only.
-- Anonymous callers (the anon key, auth.uid() null) must not execute them.
-- Sign-in and sign-up stay on Auth. The new-user profile trigger stays
-- executable by supabase_auth_admin, which is the role that inserts auth.users.

create or replace function public.list_shares_received()
returns table (
  owner_id uuid,
  owner_label text,
  shared_at timestamptz,
  customer_count bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;

  return query
  select
    s.owner_id,
    coalesce(
      nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(u.raw_user_meta_data ->> 'name'), ''),
      split_part(u.email, '@', 1),
      'IBO'
    ),
    s.created_at,
    (select count(*)::bigint from public.customers c where c.user_id = s.owner_id)
  from public.shares s
  join auth.users u on u.id = s.owner_id
  where s.recipient_id = auth.uid()
    and s.scope = 'all'
  order by s.created_at desc;
end;
$$;

create or replace function public.get_shared_circle(p_owner_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  allowed boolean;
  cust jsonb;
  acts jsonb;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;

  if p_owner_id is null then
    raise exception 'invalid_owner';
  end if;

  select exists (
    select 1
    from public.shares s
    where s.owner_id = p_owner_id
      and s.recipient_id = auth.uid()
      and s.scope = 'all'
  ) into allowed;

  if not allowed then
    raise exception 'not_shared';
  end if;

  select coalesce(jsonb_agg(row_to_json(c) order by c.name), '[]'::jsonb)
  into cust
  from (
    select id, name, phone, email, preferred, how_met, amway_id, last_contact, notes
    from public.customers
    where user_id = p_owner_id
  ) c;

  select coalesce(jsonb_agg(row_to_json(a) order by a.date desc), '[]'::jsonb)
  into acts
  from (
    select id, customer_id, date, type, notes, order_number, amount, pv
    from public.activities
    where user_id = p_owner_id
    order by date desc nulls last
    limit 500
  ) a;

  return jsonb_build_object('customers', cust, 'activities', acts);
end;
$$;

revoke all on function public.list_shares_received() from public, anon, service_role;
grant execute on function public.list_shares_received() to authenticated;

revoke all on function public.get_shared_circle(uuid) from public, anon, service_role;
grant execute on function public.get_shared_circle(uuid) to authenticated;

-- Other public functions. anon does not call these.
-- find_ibo and the Grok quota helper already reject or hide from anon;
-- repeat the revoke so a later replace cannot leave the anon grant behind.
revoke all on function public.find_ibo(text) from public, anon;
grant execute on function public.find_ibo(text) to authenticated;

revoke all on function public.find_ibo_lookup_impl(text) from public, anon, authenticated;

revoke all on function public.consume_grok_call(uuid, integer) from public, anon, authenticated;
grant execute on function public.consume_grok_call(uuid, integer) to service_role;

revoke all on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.handle_new_user() to supabase_auth_admin;
