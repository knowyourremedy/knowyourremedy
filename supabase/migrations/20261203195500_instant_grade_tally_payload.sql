-- Stores the latest Instant Grade label capture for Master review.
-- Does not alter rating_records or existing tally rows.

alter table public.instant_grade_tally
  add column if not exists latest_payload jsonb;
