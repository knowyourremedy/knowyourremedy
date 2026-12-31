-- KF-156. Optional child birth month. Do not apply until reviewed.
-- birth_month is nullable, 1-12. Month plus year cannot make a child Cabinet 18 or older.
-- Year-only rows keep the existing under-18 birth-year check.
-- Adult-cap rules stay the same as the dog Cabinet trigger.

alter table public.family_profiles
  add column if not exists birth_month smallint;

alter table public.family_profiles
  drop constraint if exists family_profiles_birth_month_check;

alter table public.family_profiles
  add constraint family_profiles_birth_month_check
  check (birth_month is null or (birth_month >= 1 and birth_month <= 12));

create or replace function public.enforce_family_adult_cap()
returns trigger
language plpgsql
as $$
declare
  adult_count integer;
  previous_adults integer;
  is_adult boolean;
  was_adult boolean;
  child_months integer;
begin
  if auth.role() = 'service_role' then
    return new;
  end if;

  if new.birth_month is not null and (new.birth_month < 1 or new.birth_month > 12) then
    raise exception 'A child Cabinet birth month must be from 1 to 12.';
  end if;

  if new.relationship = 'child' and new.birth_year is not null then
    if new.birth_month is not null then
      child_months := ((extract(year from now())::int - new.birth_year) * 12)
        + (extract(month from now())::int - new.birth_month);
      if child_months < 0 or child_months >= 216 then
        if tg_op = 'INSERT' then
          raise exception 'A child Cabinet needs a birth month and year that are under 18.';
        elsif old.birth_year is distinct from new.birth_year
          or old.birth_month is distinct from new.birth_month
          or old.relationship is distinct from new.relationship then
          raise exception 'A child Cabinet needs a birth month and year that are under 18.';
        end if;
      end if;
    elsif new.birth_year < (extract(year from now())::int - 17) or new.birth_year > extract(year from now())::int then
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

do $$
begin
  if to_regclass('public.family_profiles') is not null then
    drop trigger if exists family_profiles_adult_cap on public.family_profiles;
    create trigger family_profiles_adult_cap
      before insert or update of relationship, birth_year, birth_month on public.family_profiles
      for each row
      execute function public.enforce_family_adult_cap();
  end if;
end $$;
