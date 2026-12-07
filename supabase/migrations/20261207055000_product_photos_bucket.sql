-- Public catalog fronts for new Master publishes.
-- Does not alter rating_records and does not backfill existing rows.
-- The private review-inbox bucket is unchanged.

insert into storage.buckets (id, name, public)
values ('product-photos', 'product-photos', true)
on conflict (id) do nothing;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'product_photos_public_read'
  ) then
    create policy product_photos_public_read
    on storage.objects
    for select
    to public
    using (bucket_id = 'product-photos');
  end if;
end $$;
