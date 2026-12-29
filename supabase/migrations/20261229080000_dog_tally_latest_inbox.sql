-- Link each dog tally row to the latest matching review-inbox scan.
-- Do not apply until reviewed. Does not change grades, rating_records, or dog catalog grades.

alter table public.dog_instant_grade_tally
  add column if not exists latest_inbox_id uuid;

comment on column public.dog_instant_grade_tally.latest_inbox_id is
  'dog_review_inbox id of the latest scan saved for this tally row. Master Review uses it to load photos and label lines.';
