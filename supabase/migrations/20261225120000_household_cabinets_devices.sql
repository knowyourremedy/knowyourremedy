-- Household cabinets, family profile limits, and signed-in devices.
-- Idempotent. Do not apply until reviewed. The app degrades if these objects are absent.

-- family_profiles may already exist from an earlier dashboard setup.
do $$
begin
  if to_regclass('public.family_profiles') is not null then
    alter table public.family_profiles add column if not exists birth_year smallint;
    alter table public.family_profiles add column if not exists parent_consent_at timestamptz;
  end if;
end $$;

create table if not exists public.user_cabinet_profile_links (
  user_id uuid not null references auth.users(id) on delete cascade,
  item_key text not null,
  family_profile_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, item_key, family_profile_id)
);

do $$
begin
  if to_regclass('public.family_profiles') is not null
     and not exists (
       select 1 from pg_constraint
       where conname = 'user_cabinet_profile_links_family_profile_id_fkey'
     ) then
    alter table public.user_cabinet_profile_links
      add constraint user_cabinet_profile_links_family_profile_id_fkey
      foreign key (family_profile_id) references public.family_profiles(id) on delete cascade;
  end if;
end $$;

create index if not exists user_cabinet_profile_links_profile_idx
  on public.user_cabinet_profile_links (user_id, family_profile_id);

alter table public.user_cabinet_profile_links enable row level security;

drop policy if exists "Cabinet profile links are private" on public.user_cabinet_profile_links;
create policy "Cabinet profile links are private"
  on public.user_cabinet_profile_links
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

revoke all on public.user_cabinet_profile_links from public, anon;
grant select, insert, update, delete on public.user_cabinet_profile_links to authenticated;

create table if not exists public.active_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id text not null,
  label text not null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (user_id, device_id)
);

create index if not exists active_devices_user_seen_idx
  on public.active_devices (user_id, last_seen_at desc);

alter table public.active_devices enable row level security;

drop policy if exists "Active devices are private" on public.active_devices;
create policy "Active devices are private"
  on public.active_devices
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

revoke all on public.active_devices from public, anon;
grant select, insert, update, delete on public.active_devices to authenticated;

-- Adult cap: the account holder is adult #1, so at most one extra adult row.
-- relationship 'self' is the account holder's own cabinet and does not count as the extra adult.
-- relationship 'child' is unlimited. Existing accounts with more than one extra adult stay grandfathered
-- on updates that do not increase the adult count. service_role writes (Master path) are exempt.
create or replace function public.enforce_family_adult_cap()
returns trigger
language plpgsql
as $$
declare
  adult_count integer;
  previous_adults integer;
  is_adult boolean;
  was_adult boolean;
begin
  if auth.role() = 'service_role' then
    return new;
  end if;

  is_adult := new.relationship is distinct from 'child' and new.relationship is distinct from 'self';

  if tg_op = 'UPDATE' then
    was_adult := old.relationship is distinct from 'child' and old.relationship is distinct from 'self';
    if is_adult and not was_adult then
      select count(*) into adult_count
      from public.family_profiles
      where user_id = new.user_id
        and id is distinct from new.id
        and relationship is distinct from 'child'
        and relationship is distinct from 'self';
      if adult_count >= 1 then
        raise exception 'This account already has 2 adult Cabinets.';
      end if;
    end if;
    if is_adult and was_adult then
      select count(*) into previous_adults
      from public.family_profiles
      where user_id = new.user_id
        and relationship is distinct from 'child'
        and relationship is distinct from 'self';
      -- Grandfather: an update that does not add an adult is allowed even if the account already has extras.
      if previous_adults > 1 then
        return new;
      end if;
    end if;
    return new;
  end if;

  if is_adult then
    select count(*) into adult_count
    from public.family_profiles
    where user_id = new.user_id
      and relationship is distinct from 'child'
      and relationship is distinct from 'self';
    if adult_count >= 1 then
      raise exception 'This account already has 2 adult Cabinets.';
    end if;
  end if;

  return new;
end;
$$;

do $$
begin
  if to_regclass('public.family_profiles') is not null then
    drop trigger if exists family_profiles_adult_cap on public.family_profiles;
    create trigger family_profiles_adult_cap
      before insert or update of relationship on public.family_profiles
      for each row
      execute function public.enforce_family_adult_cap();
  end if;
end $$;
