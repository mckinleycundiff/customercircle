-- If saving an imported order fails because order_number / amount / pv are missing,
-- paste this whole file into the Supabase SQL editor and run it, then reload.
-- Purchase rows can store Amway receipt number, dollar amount, and VCS PV
-- from a Customer Lists & Orders screenshot import.

alter table public.activities
  add column if not exists order_number text,
  add column if not exists amount numeric,
  add column if not exists pv numeric;

comment on column public.activities.order_number is 'Amway Customer Receipt number';
comment on column public.activities.amount is 'Purchase dollar amount';
comment on column public.activities.pv is 'VCS PV from the receipt row';

create unique index if not exists activities_user_order_number_key
  on public.activities (user_id, order_number)
  where order_number is not null and btrim(order_number) <> '';

-- Shared circle should include the new purchase fields.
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

revoke all on function public.get_shared_circle(uuid) from public;
grant execute on function public.get_shared_circle(uuid) to authenticated;
