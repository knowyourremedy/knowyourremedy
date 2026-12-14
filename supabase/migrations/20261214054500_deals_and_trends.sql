-- Deal$ rows and an anonymous trends tally.
-- Not applied to the live database by this file. No seed and no inserts.
-- Does not alter rating_records.

create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.rating_records (id) on delete cascade,
  store_name text not null,
  product_url text not null,
  sale_price numeric(10, 2) not null,
  regular_price numeric(10, 2),
  pct_off numeric(5, 2),
  coupon_note text,
  last_checked_at timestamptz,
  expires_at timestamptz,
  in_stock boolean not null default true,
  is_affiliate boolean not null default false,
  created_at timestamptz not null default now(),
  constraint deals_sale_price_check check (sale_price >= 0),
  constraint deals_regular_price_check check (regular_price is null or regular_price >= 0),
  constraint deals_pct_off_check check (pct_off is null or (pct_off >= 0 and pct_off <= 100)),
  constraint deals_store_name_check check (char_length(btrim(store_name)) > 0),
  constraint deals_product_url_check check (char_length(btrim(product_url)) > 0)
);

create index if not exists deals_product_id_idx on public.deals (product_id);
create index if not exists deals_active_idx on public.deals (in_stock, expires_at);

alter table public.deals enable row level security;
revoke all on public.deals from public, anon, authenticated;
grant select on public.deals to anon, authenticated;
grant all on public.deals to service_role;

drop policy if exists deals_public_read on public.deals;
create policy deals_public_read on public.deals
  for select
  to anon, authenticated
  using (
    in_stock
    and btrim(product_url) <> ''
    and (expires_at is null or expires_at > now())
  );

create table if not exists public.deal_trend_events (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  product_id text,
  brand text,
  category text,
  active_name text,
  created_at timestamptz not null default now(),
  constraint deal_trend_events_kind_check
    check (kind in ('scan', 'search', 'clean_alternative', 'deal_click'))
);

create index if not exists deal_trend_events_kind_created_idx
  on public.deal_trend_events (kind, created_at desc);

alter table public.deal_trend_events enable row level security;
revoke all on public.deal_trend_events from public, anon, authenticated;
grant all on public.deal_trend_events to service_role;
