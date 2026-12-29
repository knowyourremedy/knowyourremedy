-- Growing-dog weight check-in. Do not apply until reviewed.
-- Adds is_growing and weight_updated_at on family_profiles.
-- RLS stays unchanged: the owner can update their own rows.

do $$
begin
  if to_regclass('public.family_profiles') is not null then
    alter table public.family_profiles add column if not exists is_growing boolean not null default false;
    alter table public.family_profiles add column if not exists weight_updated_at timestamptz;
    update public.family_profiles
      set weight_updated_at = created_at
      where relationship = 'dog' and weight_updated_at is null;
  end if;
end $$;
