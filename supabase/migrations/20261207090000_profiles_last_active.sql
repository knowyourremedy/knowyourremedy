-- Last activity for Master invite cards. Does not alter rating_records.

alter table public.profiles
  add column if not exists last_active_at timestamptz;

-- A signed-in person can set only their own row, and only once per UTC day.
-- The stored time is the server clock, not a client-supplied timestamp.
create or replace function public.guard_profile_last_active()
returns trigger
language plpgsql
as $$
begin
  if coalesce(auth.role(), '') = 'service_role' then
    return new;
  end if;
  if new.last_active_at is not distinct from old.last_active_at then
    return new;
  end if;
  if old.last_active_at is not null
     and (old.last_active_at at time zone 'utc')::date = (now() at time zone 'utc')::date then
    new.last_active_at := old.last_active_at;
  else
    new.last_active_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists guard_profile_last_active on public.profiles;
create trigger guard_profile_last_active
  before update on public.profiles
  for each row
  execute function public.guard_profile_last_active();

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and policyname = 'Users can update their own profile'
  ) then
    create policy "Users can update their own profile"
      on public.profiles
      for update
      using (auth.uid() = id);
  end if;
end $$;
