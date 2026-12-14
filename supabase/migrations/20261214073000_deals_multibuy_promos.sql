-- Deal$ multi-buy offers and brand-wide promos.
-- Not applied to the live database by this file. No seed and no inserts.
-- Does not alter rating_records. Existing percent deals stay valid.

create table if not exists public.deal_promos (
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
  constraint deal_promos_brand_check check (char_length(btrim(brand)) > 0),
  constraint deal_promos_store_name_check check (char_length(btrim(store_name)) > 0),
  constraint deal_promos_offer_type_check check (offer_type in ('percent', 'bogo_50', 'bogo_free', 'b2g1'))
);

create index if not exists deal_promos_store_idx on public.deal_promos (lower(btrim(store_name)));

alter table public.deal_promos enable row level security;
revoke all on public.deal_promos from public, anon, authenticated;
grant select on public.deal_promos to anon, authenticated;
grant all on public.deal_promos to service_role;

drop policy if exists deal_promos_public_read on public.deal_promos;
create policy deal_promos_public_read on public.deal_promos
  for select
  to anon, authenticated
  using (
    (starts_at is null or starts_at <= now())
    and (expires_at is null or expires_at > now())
  );

alter table public.deals alter column sale_price drop not null;

alter table public.deals add column if not exists offer_type text not null default 'percent';
alter table public.deals drop constraint if exists deals_offer_type_check;
alter table public.deals add constraint deals_offer_type_check
  check (offer_type in ('percent', 'bogo_50', 'bogo_free', 'b2g1'));

alter table public.deals add column if not exists offer_text text;
alter table public.deals add column if not exists promo_id uuid references public.deal_promos (id) on delete set null;

alter table public.deals add column if not exists effective_pct_off numeric(5, 2)
  generated always as (
    case offer_type
      when 'bogo_50' then 25::numeric
      when 'bogo_free' then 50::numeric
      when 'b2g1' then 33.3::numeric
      else pct_off
    end
  ) stored;

create index if not exists deals_promo_id_idx on public.deals (promo_id);
