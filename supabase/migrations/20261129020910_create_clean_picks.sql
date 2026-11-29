-- Clean Picks table. Same columns, types, and validation as public.rating_records.
-- A separate table keeps rating_records row counts and verdict totals unchanged.
-- Array checks reuse public.rating_records_valid_*. Those functions are not changed.
-- No seed and no inserts. medicine_cabinet and the review queue are not created here.

create table public.clean_picks (
  id text primary key,
  "productName" text not null,
  brand text not null,
  category text not null,
  barcode text,
  "formulaId" text,
  audience text,
  "minAge" numeric,
  form text,
  "recordStatus" text,
  "productType" text,
  "productSubtype" text,
  "homeopathicSubtype" text,
  "activeIngredients" jsonb not null,
  "inactiveIngredients" jsonb not null,
  "activeSafetyFlag" jsonb,
  verdict text not null,
  "honestNote" text,
  "founderHonestNote" text,
  retailers jsonb not null,
  "productImage" jsonb,
  "userPhotos" jsonb,
  "cleanAlternatives" jsonb,
  "sourcesGeneral" jsonb,
  global_partner_url text,
  is_sponsored boolean default false,
  sponsor_id text,
  click_tracker_count integer default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clean_picks_audience_check check (
    audience is null or audience in ('adult', 'kids')
  ),
  constraint clean_picks_record_status_check check (
    "recordStatus" is null
    or "recordStatus" in ('unverified', 'provisional-pending-review', 'verified')
  ),
  constraint clean_picks_product_type_check check (
    "productType" is null
    or "productType" in ('OTC', 'Vitamin', 'Supplement', 'Protein Powder', 'Drug')
  ),
  constraint clean_picks_verdict_check check (
    verdict in ('clean', 'caution', 'avoid')
  ),
  constraint clean_picks_active_ingredients_check check (
    public.rating_records_valid_active_ingredients("activeIngredients")
  ),
  constraint clean_picks_inactive_ingredients_check check (
    public.rating_records_valid_inactive_ingredients("inactiveIngredients")
  ),
  constraint clean_picks_active_safety_flag_check check (
    "activeSafetyFlag" is null
    or (
      jsonb_typeof("activeSafetyFlag") = 'object'
      and jsonb_typeof("activeSafetyFlag" -> 'description') = 'string'
      and jsonb_typeof("activeSafetyFlag" -> 'source') = 'string'
      and "activeSafetyFlag" ->> 'cappedAt' in ('caution', 'avoid')
    )
  ),
  constraint clean_picks_retailers_check check (
    public.rating_records_valid_retailers(retailers)
  ),
  constraint clean_picks_product_image_check check (
    "productImage" is null
    or (
      jsonb_typeof("productImage") = 'object'
      and jsonb_typeof("productImage" -> 'url') = 'string'
      and "productImage" ->> 'source' in ('catalog', 'user')
      and jsonb_typeof("productImage" -> 'verifiedSku') = 'boolean'
    )
  ),
  constraint clean_picks_user_photos_check check (
    "userPhotos" is null
    or public.rating_records_valid_user_photos("userPhotos")
  ),
  constraint clean_picks_clean_alternatives_check check (
    "cleanAlternatives" is null
    or public.rating_records_valid_clean_alternatives("cleanAlternatives")
  ),
  constraint clean_picks_sources_general_check check (
    "sourcesGeneral" is null
    or public.rating_records_valid_sources_general("sourcesGeneral")
  )
);

comment on table public.clean_picks is
  'Clean Picks in the RatingRecord shape. Separate from rating_records so those counts stay unchanged.';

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
