-- KF-156. Label age bounds in months. Do not apply until reviewed.
-- Nullable ints. Existing minAge stays. Grades and verdicts are not changed.
-- Unconfirmed kids rows stay null and the app falls back to minAge * 12.

alter table public.rating_records
  add column if not exists "minAgeMonths" integer;

alter table public.rating_records
  add column if not exists "maxAgeMonths" integer;
