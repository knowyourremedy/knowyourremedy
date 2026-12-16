-- One "I understand" time per account. The server clock is stored.
-- A signed-in person can set only their own row, and only while it is empty.
-- Does not alter rating_records. Applied to the live database on Dec 16, 2026.

alter table public.profiles
  add column if not exists grade_notice_acknowledged_at timestamptz;

grant update (grade_notice_acknowledged_at) on public.profiles to authenticated;

create or replace function public.guard_grade_notice_ack()
returns trigger
language plpgsql
as $$
begin
  if coalesce(auth.role(), '') = 'service_role' then
    return new;
  end if;
  if new.grade_notice_acknowledged_at is not distinct from old.grade_notice_acknowledged_at then
    return new;
  end if;
  if old.grade_notice_acknowledged_at is not null
     or auth.uid() is distinct from new.id then
    new.grade_notice_acknowledged_at := old.grade_notice_acknowledged_at;
  else
    new.grade_notice_acknowledged_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists guard_grade_notice_ack on public.profiles;
create trigger guard_grade_notice_ack
  before update on public.profiles
  for each row
  execute function public.guard_grade_notice_ack();
