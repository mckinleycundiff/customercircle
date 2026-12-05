-- Customer type (prospect vs paying customer) and Amway member monthly confirmation
alter table public.customers
  add column if not exists customer_type text not null default 'prospect',
  add column if not exists amway_member boolean not null default false,
  add column if not exists amway_membership_start date,
  add column if not exists amway_membership_confirmed_at date,
  add column if not exists amway_membership_snooze_until timestamptz,
  add column if not exists created_at timestamptz not null default now();

alter table public.customers
  drop constraint if exists customers_customer_type_check;

alter table public.customers
  add constraint customers_customer_type_check
  check (customer_type in ('prospect', 'customer'));

comment on column public.customers.customer_type is 'prospect | customer';
comment on column public.customers.amway_member is 'User-managed Amway membership flag; confirm monthly in app';
comment on column public.customers.amway_membership_start is 'Start of current membership stretch (monthly anniversary anchor)';
comment on column public.customers.amway_membership_confirmed_at is 'Date user last confirmed membership still active for current period';
comment on column public.customers.amway_membership_snooze_until is 'Hide membership prompt until this time (Confirm later)';
comment on column public.customers.created_at is 'Row created time for new-this-month KPIs';

-- Existing rows: treat as customers if they have a purchase activity (optional backfill)
update public.customers c
set customer_type = 'customer'
where customer_type = 'prospect'
  and exists (
    select 1 from public.activities a
    where a.customer_id = c.id and lower(a.type) = 'purchase'
  );