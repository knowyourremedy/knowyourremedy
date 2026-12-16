-- Last activity moves forward at most once an hour.
-- Replaces the body of guard_profile_last_active. Does not add grants.
-- Does not alter rating_records. Not applied until Brandon says so.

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
  -- A stored time inside the last hour stays put.
  -- Otherwise the server clock wins, so a client cannot move the time backward or into the future.
  if old.last_active_at is not null
     and old.last_active_at >= now() - interval '1 hour' then
    new.last_active_at := old.last_active_at;
  else
    new.last_active_at := now();
  end if;
  return new;
end;
$$;
