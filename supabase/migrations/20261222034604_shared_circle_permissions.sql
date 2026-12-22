-- Shared-circle permission: view only, or allow logging activity.
-- Existing shares become view only. New shares default to view only.
-- Recipients still cannot edit or delete the owner's customers or reminders.
-- Anonymous callers cannot read shares or customers. Login is required.

alter table public.shares
  add column if not exists permission text;

update public.shares
set permission = 'view'
where permission is null
   or permission not in ('view', 'log');

alter table public.shares
  alter column permission set default 'view';

alter table public.shares
  alter column permission set not null;

alter table public.shares
  drop constraint if exists shares_permission_check;

alter table public.shares
  add constraint shares_permission_check
  check (permission in ('view', 'log'));

create index if not exists shares_recipient_idx
  on public.shares (recipient_id);

create index if not exists shares_owner_idx
  on public.shares (owner_id);

create index if not exists customers_user_id_idx
  on public.customers (user_id);

create index if not exists activities_user_id_idx
  on public.activities (user_id);

create index if not exists activities_customer_id_idx
  on public.activities (customer_id);

create unique index if not exists shares_owner_recipient_scope_key
  on public.shares (owner_id, recipient_id, scope);

-- Recipients may read a shared circle. They may insert activity only when
-- the share permission is log. They never update or delete the owner's rows.
drop policy if exists "Users can manage own customers" on public.customers;
drop policy if exists "Recipients can view shared customers" on public.customers;
drop policy if exists customers_owner_all on public.customers;
drop policy if exists customers_recipient_select on public.customers;

create policy customers_owner_all on public.customers
  for all
  to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = user_id)
  with check ((select auth.uid()) is not null and (select auth.uid()) = user_id);

create policy customers_recipient_select on public.customers
  for select
  to authenticated
  using (
    (select auth.uid()) is not null
    and exists (
      select 1
      from public.shares s
      where s.owner_id = customers.user_id
        and s.recipient_id = (select auth.uid())
        and s.scope = 'all'
        and (s.expires_at is null or s.expires_at > now())
    )
  );

drop policy if exists "Users can manage own activities" on public.activities;
drop policy if exists activities_owner_all on public.activities;
drop policy if exists activities_recipient_select on public.activities;
drop policy if exists activities_recipient_log_insert on public.activities;

create policy activities_owner_all on public.activities
  for all
  to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = user_id)
  with check ((select auth.uid()) is not null and (select auth.uid()) = user_id);

create policy activities_recipient_select on public.activities
  for select
  to authenticated
  using (
    (select auth.uid()) is not null
    and exists (
      select 1
      from public.shares s
      where s.owner_id = activities.user_id
        and s.recipient_id = (select auth.uid())
        and s.scope = 'all'
        and (s.expires_at is null or s.expires_at > now())
    )
  );

create policy activities_recipient_log_insert on public.activities
  for insert
  to authenticated
  with check (
    (select auth.uid()) is not null
    and exists (
      select 1
      from public.customers c
      join public.shares s
        on s.owner_id = c.user_id
      where c.id = activities.customer_id
        and c.user_id = activities.user_id
        and s.recipient_id = (select auth.uid())
        and s.scope = 'all'
        and s.permission = 'log'
        and (s.expires_at is null or s.expires_at > now())
    )
  );

drop policy if exists "Users can manage own reminders" on public.reminders;
drop policy if exists reminders_owner_all on public.reminders;

create policy reminders_owner_all on public.reminders
  for all
  to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = user_id)
  with check ((select auth.uid()) is not null and (select auth.uid()) = user_id);

drop policy if exists "Owners can manage shares" on public.shares;
drop policy if exists "Recipients can view shares" on public.shares;
drop policy if exists shares_owner_insert on public.shares;
drop policy if exists shares_participant_select on public.shares;
drop policy if exists shares_owner_all on public.shares;
drop policy if exists shares_recipient_select on public.shares;

create policy shares_owner_all on public.shares
  for all
  to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = owner_id)
  with check ((select auth.uid()) is not null and (select auth.uid()) = owner_id);

create policy shares_recipient_select on public.shares
  for select
  to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = recipient_id);

alter table public.shares enable row level security;
alter table public.customers enable row level security;
alter table public.activities enable row level security;
alter table public.reminders enable row level security;

revoke all on table public.shares from public, anon;
revoke all on table public.customers from public, anon;
revoke all on table public.activities from public, anon;
revoke all on table public.reminders from public, anon;

grant select, insert, update, delete on table public.shares to authenticated;
grant select, insert, update, delete on table public.customers to authenticated;
grant select, insert, update, delete on table public.activities to authenticated;
grant select, insert, update, delete on table public.reminders to authenticated;

-- Keep last_contact current when a permitted recipient logs activity.
-- Recipients still cannot update the customer row themselves.
create or replace function public.touch_customer_last_contact()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.customers
  set last_contact = case
    when last_contact is null or last_contact < new.date then new.date
    else last_contact
  end
  where id = new.customer_id
    and user_id = new.user_id;
  return new;
end;
$$;

revoke all on function public.touch_customer_last_contact() from public, anon, authenticated;

drop trigger if exists activities_touch_last_contact on public.activities;
create trigger activities_touch_last_contact
  after insert on public.activities
  for each row
  execute function public.touch_customer_last_contact();

drop function if exists public.list_shares_received();

create function public.list_shares_received()
returns table (
  owner_id uuid,
  owner_label text,
  shared_at timestamptz,
  customer_count bigint,
  permission text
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
    (select count(*)::bigint from public.customers c where c.user_id = s.owner_id),
    s.permission
  from public.shares s
  join auth.users u on u.id = s.owner_id
  where s.recipient_id = auth.uid()
    and s.scope = 'all'
    and (s.expires_at is null or s.expires_at > now())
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
  share_permission text;
  cust jsonb;
  acts jsonb;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;

  if p_owner_id is null then
    raise exception 'invalid_owner';
  end if;

  select s.permission
  into share_permission
  from public.shares s
  where s.owner_id = p_owner_id
    and s.recipient_id = auth.uid()
    and s.scope = 'all'
    and (s.expires_at is null or s.expires_at > now())
  order by s.created_at desc
  limit 1;

  allowed := share_permission is not null;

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

  return jsonb_build_object(
    'customers', cust,
    'activities', acts,
    'permission', share_permission
  );
end;
$$;

revoke all on function public.list_shares_received() from public, anon, service_role;
grant execute on function public.list_shares_received() to authenticated;

revoke all on function public.get_shared_circle(uuid) from public, anon, service_role;
grant execute on function public.get_shared_circle(uuid) to authenticated;
