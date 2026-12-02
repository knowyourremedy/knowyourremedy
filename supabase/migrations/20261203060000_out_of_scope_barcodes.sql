-- Barcodes Instant Grade recognized as outside OTC, vitamin, and supplement scope.
-- Does not alter rating_records.

create table if not exists public.out_of_scope_barcodes (
  barcode text primary key,
  category text not null,
  product_name text,
  brand_name text,
  hit_count integer not null default 1,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  constraint out_of_scope_barcodes_category_check check (
    category in (
      'sports_nutrition',
      'food_or_beverage',
      'toothpaste_or_oral_care',
      'personal_care_or_cosmetic',
      'household',
      'prescription',
      'pet',
      'other'
    )
  )
);

alter table public.out_of_scope_barcodes enable row level security;
revoke all on public.out_of_scope_barcodes from public, anon, authenticated;
grant all on public.out_of_scope_barcodes to service_role;
