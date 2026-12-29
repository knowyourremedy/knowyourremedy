-- Dog catalog rows added from Master. Do not apply until reviewed.
-- Does not change dog JSON grades, ingredient locks, or public.rating_records.
-- Public read is limited to published rows. Writes go through the Master service route.

create table if not exists public.dog_catalog_products (
  id text primary key,
  published boolean not null default true,
  overlay_of text,
  brand text not null,
  name text not null,
  form text,
  size_or_count text,
  category text,
  barcode text,
  barcode_counts jsonb,
  barcode_count_numbers jsonb,
  image_url text,
  ingredients_verbatim text not null default '',
  ingredients jsonb not null default '[]'::jsonb,
  grade text not null,
  grade_before_dose_check text not null,
  why text not null default '',
  dose_check jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint dog_catalog_products_grade_check check (grade in ('Clean', 'Usable', 'Not clean', 'Not rated yet')),
  constraint dog_catalog_products_base_grade_check check (grade_before_dose_check in ('Clean', 'Usable', 'Not clean', 'Not rated yet'))
);

create index if not exists dog_catalog_products_published_idx
  on public.dog_catalog_products (published, updated_at desc);

alter table public.dog_catalog_products enable row level security;
revoke all on public.dog_catalog_products from public, anon, authenticated;
grant select on public.dog_catalog_products to anon, authenticated;
grant all on public.dog_catalog_products to service_role;

drop policy if exists dog_catalog_products_public_read on public.dog_catalog_products;
create policy dog_catalog_products_public_read on public.dog_catalog_products
  for select
  to anon, authenticated
  using (published = true);

alter table public.dog_instant_grade_tally
  add column if not exists barcode text,
  add column if not exists pack_count text,
  add column if not exists form text,
  add column if not exists category text,
  add column if not exists inactive_lines text[] not null default '{}',
  add column if not exists front_photo_path text,
  add column if not exists ingredients_photo_path text,
  add column if not exists facts_photo_path text,
  add column if not exists latest_payload jsonb;

alter table public.dog_review_inbox
  add column if not exists barcode text,
  add column if not exists pack_count text,
  add column if not exists form text,
  add column if not exists category text;
