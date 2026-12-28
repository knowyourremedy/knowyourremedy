-- Dog Cabinets for Phase 1. Idempotent. Do not apply until reviewed.
-- Dogs are household Cabinets with relationship 'dog'. They do not count toward the 2-adult limit.
-- Dog Instant Grade names stay out of the human unlocked_token_queue and human tally.

do $$
begin
  if to_regclass('public.family_profiles') is not null then
    alter table public.family_profiles add column if not exists dog_notice_ack_at timestamptz;
  end if;
end $$;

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

  if new.relationship = 'child' and new.birth_year is not null then
    if new.birth_year < (extract(year from now())::int - 17) or new.birth_year > extract(year from now())::int then
      if tg_op = 'INSERT' then
        raise exception 'A child Cabinet needs a birth year that is under 18.';
      elsif old.birth_year is distinct from new.birth_year or old.relationship is distinct from new.relationship then
        raise exception 'A child Cabinet needs a birth year that is under 18.';
      end if;
    end if;
  end if;

  if new.relationship = 'self' then
    perform pg_advisory_xact_lock(hashtext(new.user_id::text));
    select count(*) into adult_count
    from public.family_profiles
    where user_id = new.user_id
      and relationship = 'self'
      and (tg_op = 'INSERT' or id is distinct from new.id);
    if adult_count >= 1 and tg_op = 'INSERT' then
      raise exception 'This account already has its own Cabinet.';
    elsif adult_count >= 1 and tg_op = 'UPDATE' and old.relationship is distinct from 'self' then
      raise exception 'This account already has its own Cabinet.';
    end if;
  end if;

  is_adult := new.relationship is distinct from 'child'
    and new.relationship is distinct from 'self'
    and new.relationship is distinct from 'dog';

  if tg_op = 'UPDATE' then
    was_adult := old.relationship is distinct from 'child'
      and old.relationship is distinct from 'self'
      and old.relationship is distinct from 'dog';
    if is_adult and not was_adult then
      select count(*) into adult_count
      from public.family_profiles
      where user_id = new.user_id
        and id is distinct from new.id
        and relationship is distinct from 'child'
        and relationship is distinct from 'self'
        and relationship is distinct from 'dog';
      if adult_count >= 1 then
        raise exception 'This account already has 2 adult Cabinets.';
      end if;
    end if;
    if is_adult and was_adult then
      select count(*) into previous_adults
      from public.family_profiles
      where user_id = new.user_id
        and relationship is distinct from 'child'
        and relationship is distinct from 'self'
        and relationship is distinct from 'dog';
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
      and relationship is distinct from 'self'
      and relationship is distinct from 'dog';
    if adult_count >= 1 then
      raise exception 'This account already has 2 adult Cabinets.';
    end if;
  end if;

  return new;
end;
$$;

create table if not exists public.dog_unlocked_token_queue (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  normalized_token text not null,
  hit_count integer not null default 1,
  sample_product text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (user_id, normalized_token)
);

create table if not exists public.dog_instant_grade_tally (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  dedupe_key text not null,
  product_name text not null,
  brand_name text,
  scan_count integer not null default 1,
  last_verdict text,
  last_seen_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);

create table if not exists public.dog_review_inbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid,
  product_name text,
  brand_name text,
  inactive_lines text[] not null default '{}',
  verdict text,
  front_photo_path text,
  ingredients_photo_path text,
  facts_photo_path text,
  status text not null default 'inbox',
  created_at timestamptz not null default now()
);

alter table public.dog_unlocked_token_queue enable row level security;
alter table public.dog_instant_grade_tally enable row level security;
alter table public.dog_review_inbox enable row level security;

revoke all on public.dog_unlocked_token_queue from public, anon, authenticated;
revoke all on public.dog_instant_grade_tally from public, anon, authenticated;
revoke all on public.dog_review_inbox from public, anon, authenticated;
grant all on public.dog_unlocked_token_queue to service_role;
grant all on public.dog_instant_grade_tally to service_role;
grant all on public.dog_review_inbox to service_role;
