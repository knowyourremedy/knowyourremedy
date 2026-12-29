-- Dog Master tools. Do not apply until reviewed.
-- Does not change grades, ingredient locks, or public.rating_records.

alter table public.user_feedback
  add column if not exists species text not null default 'human';

alter table public.user_feedback
  drop constraint if exists user_feedback_species_check;
alter table public.user_feedback
  add constraint user_feedback_species_check check (species in ('human', 'dog'));

create table if not exists public.dog_barcode_link_proposals (
  id uuid primary key default gen_random_uuid(),
  scanned_code text not null,
  candidate_row_ids text[] not null default '{}',
  label_title text,
  front_photo_path text,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists public.dog_barcode_link_log (
  id uuid primary key default gen_random_uuid(),
  product_id text not null,
  barcode text not null,
  pack_count text,
  source text not null default 'master_approved',
  created_at timestamptz not null default now()
);

alter table public.dog_barcode_link_proposals enable row level security;
alter table public.dog_barcode_link_log enable row level security;
revoke all on public.dog_barcode_link_proposals from public, anon, authenticated;
revoke all on public.dog_barcode_link_log from public, anon, authenticated;
grant all on public.dog_barcode_link_proposals to service_role;
grant all on public.dog_barcode_link_log to service_role;
