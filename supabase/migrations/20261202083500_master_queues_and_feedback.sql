-- Master queues and feedback. Does not alter rating_records, profiles, clean_picks, or review_inbox.

create table if not exists public.instant_grade_tally (
  id uuid primary key default gen_random_uuid(),
  dedupe_key text unique not null,
  barcode text,
  product_name text not null,
  brand_name text,
  last_verdict text,
  scan_count integer not null default 1,
  status text not null default 'new',
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  constraint instant_grade_tally_verdict_check
    check (last_verdict is null or last_verdict in ('clean', 'caution', 'avoid', 'ungraded')),
  constraint instant_grade_tally_status_check
    check (status in ('new', 'added', 'ignored'))
);

create index if not exists instant_grade_tally_status_count_idx
  on public.instant_grade_tally (status, scan_count desc);

alter table public.instant_grade_tally enable row level security;
revoke all on public.instant_grade_tally from public, anon, authenticated;
grant all on public.instant_grade_tally to service_role;

create table if not exists public.unlocked_token_queue (
  id uuid primary key default gen_random_uuid(),
  normalized_token text unique not null,
  raw_token text not null,
  hit_count integer not null default 1,
  sample_products jsonb not null default '[]'::jsonb,
  status text not null default 'open',
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  constraint unlocked_token_queue_status_check
    check (status in ('open', 'locked', 'ignored'))
);

create index if not exists unlocked_token_queue_status_hits_idx
  on public.unlocked_token_queue (status, hit_count desc);

alter table public.unlocked_token_queue enable row level security;
revoke all on public.unlocked_token_queue from public, anon, authenticated;
grant all on public.unlocked_token_queue to service_role;

create table if not exists public.user_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  user_email text,
  category text not null default 'feedback',
  message text not null,
  status text not null default 'new',
  created_at timestamptz not null default now(),
  constraint user_feedback_category_check
    check (category in ('feedback', 'bug', 'correction', 'other')),
  constraint user_feedback_status_check
    check (status in ('new', 'resolved'))
);

create index if not exists user_feedback_status_created_idx
  on public.user_feedback (status, created_at desc);

alter table public.user_feedback enable row level security;
revoke all on public.user_feedback from public, anon, authenticated;
grant all on public.user_feedback to service_role;
