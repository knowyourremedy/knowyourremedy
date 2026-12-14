-- In-store Deal$ near a ZIP. Kroger family is the only chain in this pilot.
-- Not applied to the live database by this file. No seed prices and no user coordinates.
-- Does not alter rating_records.

alter table public.profiles add column if not exists deal_zip text;
alter table public.profiles drop constraint if exists profiles_deal_zip_check;
alter table public.profiles add constraint profiles_deal_zip_check
  check (deal_zip is null or deal_zip ~ '^[0-9]{5}$');

drop policy if exists profiles_read_own_deal_zip on public.profiles;
create policy profiles_read_own_deal_zip on public.profiles
  for select to authenticated
  using (id = auth.uid());

drop policy if exists profiles_update_own_deal_zip on public.profiles;
create policy profiles_update_own_deal_zip on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create table if not exists public.local_stores (
  chain text not null,
  store_id text not null,
  name text not null,
  address text,
  lat double precision,
  lng double precision,
  zip text,
  state text,
  banner text,
  last_seen_at timestamptz,
  primary key (chain, store_id)
);

create table if not exists public.local_deals (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.rating_records (id) on delete cascade,
  chain text not null,
  store_id text not null,
  store_name text not null,
  sale_price numeric(10, 2),
  regular_price numeric(10, 2),
  pct_off numeric(5, 2),
  offer_type text not null default 'percent',
  offer_text text,
  product_url text,
  last_checked_at timestamptz,
  expires_at timestamptz,
  in_stock boolean not null default false,
  fail_count integer not null default 0,
  unique (product_id, chain, store_id),
  constraint local_deals_offer_type_check check (offer_type in ('percent', 'bogo_50', 'bogo_free', 'b2g1')),
  constraint local_deals_fail_count_check check (fail_count >= 0)
);

create index if not exists local_deals_store_idx on public.local_deals (chain, store_id);
create index if not exists local_stores_zip_idx on public.local_stores (zip);

create table if not exists public.local_chain_status (
  chain text primary key,
  enabled boolean not null default false,
  last_success_rate numeric(5, 2),
  last_test_at timestamptz,
  notes text
);

insert into public.local_chain_status (chain, enabled, notes)
values (
  'kroger',
  false,
  'Stays off until the real-store test: 3 UPCs, 2 stores, 2 states, then 3 days at 95% refresh success or better.'
)
on conflict (chain) do nothing;

alter table public.local_stores enable row level security;
alter table public.local_deals enable row level security;
alter table public.local_chain_status enable row level security;

revoke all on public.local_stores, public.local_deals, public.local_chain_status from public, anon;
grant select on public.local_stores, public.local_deals, public.local_chain_status to authenticated;
grant all on public.local_stores, public.local_deals, public.local_chain_status to service_role;

drop policy if exists local_stores_read on public.local_stores;
create policy local_stores_read on public.local_stores for select to authenticated using (true);
drop policy if exists local_deals_read on public.local_deals;
create policy local_deals_read on public.local_deals for select to authenticated using (true);
drop policy if exists local_chain_status_read on public.local_chain_status;
create policy local_chain_status_read on public.local_chain_status for select to authenticated using (true);

-- Column privilege for the signed-in ZIP save. Needed when profile writes
-- are limited to named columns (20261214160000). Harmless if that revoke
-- has not run yet.
grant update (deal_zip) on public.profiles to authenticated;
