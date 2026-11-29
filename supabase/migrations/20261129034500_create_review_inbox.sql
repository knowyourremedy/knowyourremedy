-- Review inbox for scan-miss photo submissions.
-- Authenticated users may insert their own row. Nobody else can read it
-- through the API. The server reads and writes with the service role.
-- rating_records is not changed.

create table public.review_inbox (
  id uuid primary key default gen_random_uuid(),
  upc text not null,
  product_name text,
  form text,
  pack_count text,
  inactive_lines jsonb not null,
  front_photo_path text,
  facts_photo_path text,
  submitted_by uuid,
  status text not null default 'inbox',
  gate jsonb,
  created_at timestamptz not null default now(),
  constraint review_inbox_status_check check (status in ('inbox', 'published')),
  constraint review_inbox_lines_check check (jsonb_typeof(inactive_lines) = 'array')
);

alter table public.review_inbox enable row level security;

create policy review_inbox_insert_own
on public.review_inbox
for insert
to authenticated
with check (submitted_by = auth.uid());

insert into storage.buckets (id, name, public)
values ('review-inbox', 'review-inbox', false)
on conflict (id) do nothing;

create policy review_inbox_storage_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'review-inbox'
  and (storage.foldername(name))[1] = auth.uid()::text
);
