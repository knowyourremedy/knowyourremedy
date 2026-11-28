-- SELECT-only read of public.rating_records for the public API roles.
-- No INSERT, UPDATE, or DELETE policy. RLS stays enabled.
-- Not applied to the live database by this file. Apply it after merge.

create policy rating_records_public_read
on public.rating_records
for select
to anon, authenticated
using (true);
