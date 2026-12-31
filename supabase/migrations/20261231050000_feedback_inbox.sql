-- Feedback notes can carry a product name and a private photo.
-- Signed-in users may insert their own note. They cannot read feedback.
-- Master reads and updates through the server. rating_records is not changed.

alter table public.user_feedback
  add column if not exists product_name text,
  add column if not exists product_id text,
  add column if not exists photo_path text,
  add column if not exists display_name text;

alter table public.user_feedback
  drop constraint if exists user_feedback_category_check;
alter table public.user_feedback
  add constraint user_feedback_category_check
  check (category in ('feedback', 'concern', 'idea', 'product', 'bug', 'correction', 'other'));

alter table public.user_feedback
  drop constraint if exists user_feedback_status_check;
alter table public.user_feedback
  add constraint user_feedback_status_check
  check (status in ('new', 'read', 'resolved', 'archived'));

grant insert on public.user_feedback to authenticated;

drop policy if exists user_feedback_insert_own on public.user_feedback;
create policy user_feedback_insert_own
on public.user_feedback
for insert
to authenticated
with check (user_id = auth.uid());

insert into storage.buckets (id, name, public)
values ('feedback-photos', 'feedback-photos', false)
on conflict (id) do nothing;

drop policy if exists feedback_photos_insert_own on storage.objects;
create policy feedback_photos_insert_own
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'feedback-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);
