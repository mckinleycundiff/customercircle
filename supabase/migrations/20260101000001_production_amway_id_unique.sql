-- Unique self-attested Amway IBO numbers (Phase 0 onboarding).

update public.profiles
set amway_id = nullif(btrim(amway_id), '')
where amway_id is distinct from nullif(btrim(amway_id), '');

create unique index if not exists profiles_amway_id_unique
  on public.profiles (amway_id)
  where amway_id is not null and amway_id <> '';

create or replace function public.profiles_normalize_amway_id()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.amway_id := nullif(btrim(coalesce(new.amway_id, '')), '');
  return new;
end;
$$;

drop trigger if exists profiles_normalize_amway_id on public.profiles;
create trigger profiles_normalize_amway_id
before insert or update of amway_id
on public.profiles
for each row
execute function public.profiles_normalize_amway_id();

revoke all on function public.profiles_normalize_amway_id() from public, anon, authenticated;