-- Shopper front photo offered when a barcode link lands on a brand-logo row.
-- Master approves, undoes, or dismisses the swap. The catalog write is productImage only.
-- Not applied until Brandon says so.

alter table public.barcode_link_log
  add column if not exists front_photo_path text,
  add column if not exists photo_status text,
  add column if not exists previous_product_image jsonb;

alter table public.barcode_link_log
  drop constraint if exists barcode_link_log_photo_status_check;

alter table public.barcode_link_log
  add constraint barcode_link_log_photo_status_check
  check (photo_status is null or photo_status in ('available', 'approved', 'dismissed'));

create table if not exists public.barcode_link_photo_events (
  id uuid primary key default gen_random_uuid(),
  link_id uuid not null references public.barcode_link_log (id),
  row_id text not null,
  action text not null,
  actor uuid,
  created_at timestamptz not null default now(),
  constraint barcode_link_photo_events_action_check
    check (action in ('approve', 'undo', 'dismiss'))
);

alter table public.barcode_link_photo_events enable row level security;

revoke all on public.barcode_link_photo_events from public, anon, authenticated;
grant all on public.barcode_link_photo_events to service_role;
