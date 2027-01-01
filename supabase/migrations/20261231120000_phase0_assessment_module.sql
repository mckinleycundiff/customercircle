-- Phase 0: Health Interest assessment module (CustomerCircle v3)

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- IBO profile fields (extends public.profiles)
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists first_name text,
  add column if not exists last_name text,
  add column if not exists photo_url text,
  add column if not exists assessment_public_token text,
  add column if not exists default_assessment_type_id uuid,
  add column if not exists onboarding_complete boolean not null default false;

create unique index if not exists profiles_assessment_token_unique
  on public.profiles (assessment_public_token)
  where assessment_public_token is not null;

-- ---------------------------------------------------------------------------
-- Customers: assessment source + persona
-- ---------------------------------------------------------------------------
alter table public.customers
  add column if not exists source text not null default 'manual',
  add column if not exists latest_persona text,
  add column if not exists latest_assessment_submission_id uuid;

alter table public.customers
  drop constraint if exists customers_source_check;
alter table public.customers
  add constraint customers_source_check
  check (source in ('manual', 'assessment'));

comment on column public.customers.source is 'manual | assessment';
comment on column public.customers.latest_persona is 'already_investing | ready_to_start | casual_interest | not_ready';

-- ---------------------------------------------------------------------------
-- Assessment catalog
-- ---------------------------------------------------------------------------
create table if not exists public.assessment_types (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.assessment_versions (
  id uuid primary key default gen_random_uuid(),
  assessment_type_id uuid not null references public.assessment_types(id) on delete cascade,
  version_number int not null,
  published_at timestamptz not null default now(),
  is_active boolean not null default false,
  questions_json jsonb not null default '[]'::jsonb,
  scoring_json jsonb not null default '{}'::jsonb,
  unique (assessment_type_id, version_number)
);

create table if not exists public.assessment_submissions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  assessment_version_id uuid not null references public.assessment_versions(id),
  answers_json jsonb not null,
  dimension_scores_json jsonb not null default '{}'::jsonb,
  persona text not null check (persona in (
    'already_investing', 'ready_to_start', 'casual_interest', 'not_ready'
  )),
  is_update boolean not null default false,
  ibo_seen_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists assessment_submissions_owner_created
  on public.assessment_submissions (owner_id, created_at desc);

create index if not exists assessment_submissions_customer
  on public.assessment_submissions (customer_id, created_at desc);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.assessment_types enable row level security;
alter table public.assessment_versions enable row level security;
alter table public.assessment_submissions enable row level security;

drop policy if exists assessment_types_select_authenticated on public.assessment_types;
create policy assessment_types_select_authenticated
  on public.assessment_types for select to authenticated using (active = true);

drop policy if exists assessment_versions_select_authenticated on public.assessment_versions;
create policy assessment_versions_select_authenticated
  on public.assessment_versions for select to authenticated
  using (is_active = true);

drop policy if exists assessment_submissions_select_own on public.assessment_submissions;
create policy assessment_submissions_select_own
  on public.assessment_submissions for select to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists assessment_submissions_update_seen on public.assessment_submissions;
create policy assessment_submissions_update_seen
  on public.assessment_submissions for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

revoke insert, delete on public.assessment_submissions from anon, authenticated;
revoke all on public.assessment_versions from anon;
revoke insert, update, delete on public.assessment_types from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Seed: health_interest v1
-- ---------------------------------------------------------------------------
insert into public.assessment_types (slug, name, description, active)
values (
  'health_interest',
  'Health interest',
  'Two-minute wellness check for prospect persona scoring.',
  true
)
on conflict (slug) do nothing;

do $$
declare
  v_type_id uuid;
  v_questions jsonb := $json$
[
  {"id":"q1","type":"single","prompt":"What's the main thing you want help with right now?","options":[
    {"id":"feel_better","label":"Feel better day to day","scores":{"commitment":15,"spend_level":5}},
    {"id":"energy","label":"More energy","scores":{"commitment":20,"spend_level":5}},
    {"id":"weight","label":"Weight / body composition","scores":{"commitment":25,"spend_level":10}},
    {"id":"sport","label":"Sports / performance","scores":{"commitment":20,"spend_level":15}},
    {"id":"unsure","label":"I should do something but unsure","scores":{"commitment":5,"spend_level":0}},
    {"id":"browse","label":"Just browsing","scores":{"commitment":0,"spend_level":0}}
  ]},
  {"id":"q2","type":"single","prompt":"How ready are you to invest time or money in your health in the next 90 days?","options":[
    {"id":"very_ready","label":"Very ready—I want a clear plan","scores":{"commitment":35,"price_sensitivity":-10}},
    {"id":"somewhat","label":"Somewhat ready—need guidance","scores":{"commitment":25,"price_sensitivity":0}},
    {"id":"cautious","label":"Curious but cautious","scores":{"commitment":10,"price_sensitivity":15}},
    {"id":"low_spend","label":"Not planning to spend much","scores":{"commitment":5,"price_sensitivity":35}},
    {"id":"no_change","label":"Not looking to change right now","scores":{"commitment":0,"price_sensitivity":20}}
  ]},
  {"id":"q3","type":"multi","prompt":"What vitamins, supplements, or similar are you currently taking?","exclusive_option":"none","options":[
    {"id":"none","label":"None","scores":{}},
    {"id":"multi","label":"Multivitamin","scores":{"supplement_sophistication":15,"spend_level":10}},
    {"id":"protein","label":"Protein / sports nutrition","scores":{"supplement_sophistication":20,"spend_level":15}},
    {"id":"omega","label":"Omega / fish oil","scores":{"supplement_sophistication":15,"spend_level":10}},
    {"id":"gut","label":"Gut / probiotics","scores":{"supplement_sophistication":20,"spend_level":15}},
    {"id":"energy_supp","label":"Energy / pre-workout","scores":{"supplement_sophistication":15,"spend_level":10}},
    {"id":"weight_supp","label":"Weight management","scores":{"supplement_sophistication":20,"spend_level":15}},
    {"id":"several","label":"I take several things regularly","scores":{"supplement_sophistication":35,"spend_level":25}},
    {"id":"other","label":"Other","scores":{"supplement_sophistication":15,"spend_level":10},"allows_text":true}
  ]},
  {"id":"q4","type":"single","prompt":"Roughly how much do you spend per month on supplements, protein, vitamins, or wellness apps?","options":[
    {"id":"0","label":"$0","scores":{"spend_level":0,"price_sensitivity":10}},
    {"id":"1_25","label":"$1–$25","scores":{"spend_level":15,"price_sensitivity":15}},
    {"id":"26_75","label":"$26–$75","scores":{"spend_level":35,"price_sensitivity":0}},
    {"id":"76_150","label":"$76–$150","scores":{"spend_level":55,"price_sensitivity":-10}},
    {"id":"150p","label":"$150+","scores":{"spend_level":75,"price_sensitivity":-15}},
    {"id":"na","label":"Prefer not to say","scores":{"spend_level":20,"price_sensitivity":0}}
  ]},
  {"id":"q5","type":"single","prompt":"How often do you exercise or train in a typical week?","options":[
    {"id":"rare","label":"Rarely","scores":{"activity":0}},
    {"id":"1_2","label":"1–2 times","scores":{"activity":20}},
    {"id":"3_4","label":"3–4 times","scores":{"activity":50}},
    {"id":"5p","label":"5+ times","scores":{"activity":70}},
    {"id":"active_day","label":"I'm active all day (work / kids / job)","scores":{"activity":40}}
  ]},
  {"id":"q6","type":"multi","prompt":"Do you use any paid health or fitness tools?","options":[
    {"id":"none_paid","label":"None","scores":{}},
    {"id":"gym","label":"Gym / studio membership","scores":{"spend_level":20,"activity":25}},
    {"id":"app","label":"Fitness app or coaching","scores":{"spend_level":25,"activity":15}},
    {"id":"meal","label":"Meal kit / nutrition program","scores":{"spend_level":25,"activity":10}},
    {"id":"wearable","label":"Wearable (Whoop, Apple Watch fitness, etc.)","scores":{"spend_level":20,"activity":15}},
    {"id":"multi_paid","label":"Multiple of the above","scores":{"spend_level":35,"activity":20}}
  ]},
  {"id":"q7","type":"single","prompt":"Where do you usually shop for vitamins or supplements?","options":[
    {"id":"mass","label":"Grocery / mass retail (Walmart, Costco, etc.)","scores":{"retail_preference":70,"price_sensitivity":25}},
    {"id":"drug","label":"Drug store / chain","scores":{"retail_preference":40,"price_sensitivity":15}},
    {"id":"online","label":"Online (Amazon, etc.)","scores":{"retail_preference":30,"price_sensitivity":10}},
    {"id":"specialty","label":"Specialty / health store","scores":{"retail_preference":10,"price_sensitivity":-10}},
    {"id":"trusted","label":"Mostly brands recommended by someone I trust","scores":{"retail_preference":5,"price_sensitivity":0}}
  ]},
  {"id":"q8","type":"single","prompt":"Have you ever thought about earning from wellness or sharing products you believe in?","options":[
    {"id":"yes","label":"Yes, seriously","scores":{"commitment":25,"spend_level":20}},
    {"id":"maybe","label":"Maybe someday","scores":{"commitment":15,"spend_level":10}},
    {"id":"no","label":"No—only personal use","scores":{}},
    {"id":"unsure_biz","label":"Not sure what that means","scores":{"commitment":5,"spend_level":0}}
  ]},
  {"id":"q9","type":"single","prompt":"What kind of help sounds best?","options":[
    {"id":"starter","label":"A simple starter plan","scores":{"commitment":5}},
    {"id":"step","label":"Someone to walk me step by step","scores":{"commitment":10}},
    {"id":"deep","label":"Deep dive—I already know a lot","scores":{"supplement_sophistication":10}},
    {"id":"later","label":"Just send me info for later","scores":{"commitment":0,"price_sensitivity":10}}
  ]}
]
$json$::jsonb;
begin
  select id into v_type_id from public.assessment_types where slug = 'health_interest';
  if v_type_id is null then
    return;
  end if;
  update public.assessment_versions set is_active = false where assessment_type_id = v_type_id;
  if not exists (
    select 1 from public.assessment_versions
    where assessment_type_id = v_type_id and version_number = 1
  ) then
    insert into public.assessment_versions (
      assessment_type_id, version_number, is_active, questions_json, scoring_json
    ) values (
      v_type_id,
      1,
      true,
      v_questions,
      '{"supplement_cap_q3":40,"normalize_max_raw":100}'::jsonb
    );
  else
    update public.assessment_versions
    set questions_json = v_questions, is_active = true
    where assessment_type_id = v_type_id and version_number = 1;
  end if;
  update public.assessment_versions set is_active = false
  where assessment_type_id = v_type_id and version_number <> 1;
end $$;

-- ---------------------------------------------------------------------------
-- Assessment token for profiles
-- ---------------------------------------------------------------------------
create or replace function public.gen_assessment_token()
returns text
language sql
volatile
set search_path = public, extensions
as $$
  select translate(encode(gen_random_bytes(12), 'base64'), '/+', '_-');
$$;

create or replace function public.profiles_assessment_token_default()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if new.assessment_public_token is null or trim(new.assessment_public_token) = '' then
    new.assessment_public_token := public.gen_assessment_token();
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_assessment_token_default on public.profiles;
create trigger profiles_assessment_token_default
before insert on public.profiles
for each row execute function public.profiles_assessment_token_default();

update public.profiles
set assessment_public_token = public.gen_assessment_token()
where assessment_public_token is null;

revoke all on function public.gen_assessment_token() from public, anon, authenticated;