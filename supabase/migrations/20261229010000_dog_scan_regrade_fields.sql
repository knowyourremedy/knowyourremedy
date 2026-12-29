-- Dog scan history can be regraded at the dog's current weight.
-- Do not apply until reviewed. Display already regrades from stored ingredient lines.
-- This adds the dose text and catalog id so a later weight change can rerun the dose check.

alter table public.dog_review_inbox
  add column if not exists catalog_product_id text,
  add column if not exists dose_lines text[] not null default '{}';

comment on column public.dog_review_inbox.catalog_product_id is
  'Catalog product id when the scan matched. Display grade comes from gradeDogProduct at the current dog weight, not from verdict.';
comment on column public.dog_review_inbox.dose_lines is
  'Label lines used to reparse dose amounts. The stored verdict is not the display grade.';
