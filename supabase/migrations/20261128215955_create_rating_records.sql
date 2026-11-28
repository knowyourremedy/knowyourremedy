-- Rating records table. Matches RatingRecord in lib/ratingRecord.ts.
-- Nested objects and arrays are jsonb. Their fields are not separate columns.
-- created_at and updated_at are table metadata, not RatingRecord fields.
-- Not applied to a live database by this file. No seed and no inserts.
-- medicine_cabinet and the submission/review queue are not created here.

create table public.rating_records (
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
  constraint rating_records_audience_check check (
    audience is null or audience in ('adult', 'kids')
  ),
  constraint rating_records_record_status_check check (
    "recordStatus" is null
    or "recordStatus" in ('unverified', 'provisional-pending-review', 'verified')
  ),
  constraint rating_records_product_type_check check (
    "productType" is null
    or "productType" in ('OTC', 'Vitamin', 'Supplement', 'Protein Powder', 'Drug')
  ),
  constraint rating_records_verdict_check check (
    verdict in ('clean', 'caution', 'avoid')
  ),
  constraint rating_records_active_ingredients_check check (
    jsonb_typeof("activeIngredients") = 'array'
    and not exists (
      select 1
      from jsonb_array_elements("activeIngredients") as item
      where jsonb_typeof(item) <> 'object'
        or jsonb_typeof(item -> 'name') <> 'string'
        or (
          item ? 'strength'
          and jsonb_typeof(item -> 'strength') <> 'string'
        )
    )
  ),
  constraint rating_records_inactive_ingredients_check check (
    jsonb_typeof("inactiveIngredients") = 'array'
    and not exists (
      select 1
      from jsonb_array_elements("inactiveIngredients") as item
      where jsonb_typeof(item) <> 'object'
        or jsonb_typeof(item -> 'name') <> 'string'
        or item ->> 'riskLevel' not in ('cleared', 'limited', 'moderate', 'high')
        or (
          item ? 'source'
          and jsonb_typeof(item -> 'source') <> 'string'
        )
        or (
          item ? 'why'
          and jsonb_typeof(item -> 'why') <> 'string'
        )
        or (
          item ? 'stackCountExempt'
          and jsonb_typeof(item -> 'stackCountExempt') <> 'boolean'
        )
    )
  ),
  constraint rating_records_active_safety_flag_check check (
    "activeSafetyFlag" is null
    or (
      jsonb_typeof("activeSafetyFlag") = 'object'
      and jsonb_typeof("activeSafetyFlag" -> 'description') = 'string'
      and jsonb_typeof("activeSafetyFlag" -> 'source') = 'string'
      and "activeSafetyFlag" ->> 'cappedAt' in ('caution', 'avoid')
    )
  ),
  constraint rating_records_retailers_check check (
    jsonb_typeof(retailers) = 'array'
    and not exists (
      select 1
      from jsonb_array_elements(retailers) as item
      where jsonb_typeof(item) <> 'string'
    )
  ),
  constraint rating_records_product_image_check check (
    "productImage" is null
    or (
      jsonb_typeof("productImage") = 'object'
      and jsonb_typeof("productImage" -> 'url') = 'string'
      and "productImage" ->> 'source' in ('catalog', 'user')
      and jsonb_typeof("productImage" -> 'verifiedSku') = 'boolean'
    )
  ),
  constraint rating_records_user_photos_check check (
    "userPhotos" is null
    or (
      jsonb_typeof("userPhotos") = 'array'
      and not exists (
        select 1
        from jsonb_array_elements("userPhotos") as item
        where jsonb_typeof(item) <> 'object'
          or jsonb_typeof(item -> 'url') <> 'string'
          or item ->> 'source' not in ('catalog', 'user')
          or jsonb_typeof(item -> 'verifiedSku') <> 'boolean'
      )
    )
  ),
  constraint rating_records_clean_alternatives_check check (
    "cleanAlternatives" is null
    or (
      jsonb_typeof("cleanAlternatives") = 'array'
      and not exists (
        select 1
        from jsonb_array_elements("cleanAlternatives") as item
        where jsonb_typeof(item) <> 'object'
          or jsonb_typeof(item -> 'productId') <> 'string'
          or jsonb_typeof(item -> 'rankReason') <> 'string'
      )
    )
  ),
  constraint rating_records_sources_general_check check (
    "sourcesGeneral" is null
    or (
      jsonb_typeof("sourcesGeneral") = 'array'
      and not exists (
        select 1
        from jsonb_array_elements("sourcesGeneral") as item
        where jsonb_typeof(item) <> 'string'
      )
    )
  )
);

comment on table public.rating_records is
  'One row per RatingRecord. Primary key is the existing text id.';

comment on column public.rating_records."activeIngredients" is
  'ActiveIngredient[]: name text, optional strength text.';

comment on column public.rating_records."inactiveIngredients" is
  'IngredientFlag[]: name, riskLevel cleared|limited|moderate|high, optional source, stackCountExempt, why.';

comment on column public.rating_records."activeSafetyFlag" is
  'ActiveSafetyFlag: description, cappedAt caution|avoid, source.';

comment on column public.rating_records."productImage" is
  'ProductImage: url, source catalog|user, verifiedSku boolean.';

comment on column public.rating_records."userPhotos" is
  'ProductImage[]: url, source catalog|user, verifiedSku boolean.';

comment on column public.rating_records."cleanAlternatives" is
  'CleanAlternative[]: productId, rankReason.';

comment on column public.rating_records.is_sponsored is
  'Nullable. Omitted inserts use false. Explicit null stays null.';

comment on column public.rating_records.click_tracker_count is
  'Nullable integer. Omitted inserts use 0. Explicit null stays null.';

create or replace function public.set_rating_records_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger rating_records_set_updated_at
before update on public.rating_records
for each row
execute function public.set_rating_records_updated_at();

alter table public.rating_records enable row level security;
