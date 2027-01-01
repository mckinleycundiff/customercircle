-- Fresh Supabase project bootstrap: core tables Phase 0 + legacy IBO apps need.
-- Dev projects created before this repo may already have these tables; skip on dev.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  amway_id text,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  phone text,
  email text,
  how_met text,
  preferred text default 'Text',
  notes text,
  sponsor_id uuid,
  stage text default 'First Order',
  product_interests text[],
  birthday date,
  last_contact date,
  inactivity_days integer default 14,
  customer_type text not null default 'prospect',
  amway_member boolean not null default false,
  amway_membership_start date,
  amway_membership_confirmed_at date,
  amway_membership_snooze_until timestamptz,
  outreach_protocol text not null default 'none',
  protocol_anchor date,
  protocol_meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz default now(),
  constraint customers_customer_type_check check (customer_type in ('prospect', 'customer'))
);

create index if not exists customers_user_id_idx on public.customers (user_id);

alter table public.profiles enable row level security;
alter table public.customers enable row level security;

drop policy if exists "Users can manage own profile" on public.profiles;
create policy "Users can manage own profile"
  on public.profiles for all to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists customers_owner_all on public.customers;
create policy customers_owner_all
  on public.customers for all to authenticated
  using ((select auth.uid()) is not null and (select auth.uid()) = user_id)
  with check ((select auth.uid()) is not null and (select auth.uid()) = user_id);