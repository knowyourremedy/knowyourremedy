-- Editorial Clean Picks. Not a copy of rating_records.
-- This file replaces the unapplied rating-record-shaped draft of the same name.
-- No seed and no inserts.

create table public.clean_picks (
  id text primary key,
  name text not null,
  category text not null,
  rank integer not null,
  why text not null,
  verdict text,
  rating_record_id text references public.rating_records (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clean_picks_verdict_check check (
    verdict is null or verdict in ('clean', 'caution', 'avoid')
  )
);

comment on table public.clean_picks is
  'Editorial Clean Picks. why is the existing pick text. rating_record_id is set only when that id already exists.';

create or replace function public.set_clean_picks_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

create trigger clean_picks_set_updated_at
before update on public.clean_picks
for each row
execute function public.set_clean_picks_updated_at();

alter table public.clean_picks enable row level security;

create policy clean_picks_public_read
on public.clean_picks
for select
to anon, authenticated
using (true);
