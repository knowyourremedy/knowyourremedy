-- Master dog queues need the same status field as the human queues.
-- Additive only. Does not change human rating_records or human grades.

alter table public.dog_instant_grade_tally
  add column if not exists status text not null default 'new';

alter table public.dog_unlocked_token_queue
  add column if not exists status text not null default 'open';
