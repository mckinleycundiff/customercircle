-- Phase 1: store FCM / web push tokens per IBO (sending wired in edge function later).

create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  platform text not null check (platform in ('android', 'ios', 'web')),
  token text not null,
  device_label text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists push_tokens_user_token on public.push_tokens (user_id, token);

alter table public.profiles
  add column if not exists push_notify_assessment boolean not null default true;

alter table public.push_tokens enable row level security;

drop policy if exists push_tokens_owner_all on public.push_tokens;
create policy push_tokens_owner_all
  on public.push_tokens for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

comment on table public.push_tokens is 'FCM or Web Push registration per device';
comment on column public.profiles.push_notify_assessment is 'Send push when a prospect completes an assessment';