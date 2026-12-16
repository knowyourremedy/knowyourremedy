-- Launch-update emails from the public landing page.
-- Readable by the service role only. Not applied until Brandon says so.
-- Does not alter rating_records.

create table if not exists public.launch_signups (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  created_at timestamptz not null default now(),
  constraint launch_signups_email_unique unique (email)
);

alter table public.launch_signups enable row level security;

revoke all on public.launch_signups from public, anon, authenticated;
grant all on public.launch_signups to service_role;
