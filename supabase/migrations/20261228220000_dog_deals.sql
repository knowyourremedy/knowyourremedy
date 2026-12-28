-- Dog Deal$ rows and brand promos.
-- Mirrors public.deals and public.deal_promos.
-- Does not alter public.deals, public.deal_promos, or public.rating_records.
-- product_id is the dog catalog product id. No foreign key to rating_records.

create table if not exists public.dog_deal_promos (
  id uuid primary key default gen_random_uuid(),
  brand text not null,
  store_name text not null,
  offer_type text not null,
  offer_text text,
  promo_url text,
  starts_at timestamptz,
  expires_at timestamptz,
  last_checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint dog_deal_promos_brand_check check (char_length(btrim(brand)) > 0),
  constraint dog_deal_promos_store_name_check check (char_length(btrim(store_name)) > 0),
  constraint dog_deal_promos_offer_type_check check (offer_type in ('percent', 'bogo_50', 'bogo_free', 'b2g1'))
);

create index if not exists dog_deal_promos_store_idx on public.dog_deal_promos (lower(btrim(store_name)));

alter table public.dog_deal_promos enable row level security;
revoke all on public.dog_deal_promos from public, anon, authenticated;
grant select on public.dog_deal_promos to anon, authenticated;
grant all on public.dog_deal_promos to service_role;

drop policy if exists dog_deal_promos_public_read on public.dog_deal_promos;
create policy dog_deal_promos_public_read on public.dog_deal_promos
  for select
  to anon, authenticated
  using (
    (starts_at is null or starts_at <= now())
    and (expires_at is null or expires_at > now())
  );

create table if not exists public.dog_deals (
  id uuid primary key default gen_random_uuid(),
  product_id text not null,
  store_name text not null,
  product_url text not null,
  sale_price numeric(10, 2),
  regular_price numeric(10, 2),
  pct_off numeric(5, 2),
  coupon_note text,
  last_checked_at timestamptz,
  expires_at timestamptz,
  in_stock boolean not null default true,
  is_affiliate boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  offer_type text not null default 'percent',
  offer_text text,
  promo_id uuid references public.dog_deal_promos (id) on delete set null,
  effective_pct_off numeric(5, 2) generated always as (
    case offer_type
      when 'bogo_50' then 25::numeric
      when 'bogo_free' then 50::numeric
      when 'b2g1' then 33.3::numeric
      else pct_off
    end
  ) stored,
  constraint dog_deals_sale_price_check check (sale_price >= 0),
  constraint dog_deals_regular_price_check check (regular_price is null or regular_price >= 0),
  constraint dog_deals_pct_off_check check (pct_off is null or (pct_off >= 0 and pct_off <= 100)),
  constraint dog_deals_store_name_check check (char_length(btrim(store_name)) > 0),
  constraint dog_deals_product_url_check check (char_length(btrim(product_url)) > 0),
  constraint dog_deals_offer_type_check check (offer_type in ('percent', 'bogo_50', 'bogo_free', 'b2g1'))
);

create index if not exists dog_deals_product_id_idx on public.dog_deals (product_id);
create index if not exists dog_deals_active_idx on public.dog_deals (in_stock, expires_at);
create unique index if not exists dog_deals_product_store_uniq
  on public.dog_deals (product_id, lower(btrim(store_name)));
create index if not exists dog_deals_active_partial_idx
  on public.dog_deals (product_id, expires_at)
  where in_stock;
create index if not exists dog_deals_promo_id_idx on public.dog_deals (promo_id);

alter table public.dog_deals enable row level security;
revoke all on public.dog_deals from public, anon, authenticated;
grant select on public.dog_deals to anon, authenticated;
grant all on public.dog_deals to service_role;

drop policy if exists dog_deals_public_read on public.dog_deals;
create policy dog_deals_public_read on public.dog_deals
  for select
  to anon, authenticated
  using (
    in_stock
    and btrim(product_url) <> ''
    and (expires_at is null or expires_at > now())
  );
