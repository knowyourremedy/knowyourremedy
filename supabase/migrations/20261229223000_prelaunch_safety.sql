-- Pre-launch safety. Do not apply until Brandon says so.
-- Does not change rating_records rows, grades, or grading logic.
-- Invite-only signup, rate-limit counters, review-inbox write lockdown,
-- and function search_path hardening.

-- One-row launch switch. invite_required stays on until public launch.
create table if not exists public.app_launch_settings (
  id integer primary key default 1 check (id = 1),
  invite_required boolean not null default true,
  master_emails text[] not null default '{}',
  updated_at timestamptz not null default now()
);

insert into public.app_launch_settings (id, invite_required)
values (1, true)
on conflict (id) do nothing;

alter table public.app_launch_settings enable row level security;
revoke all on public.app_launch_settings from public, anon, authenticated;
grant all on public.app_launch_settings to service_role;
grant select on public.app_launch_settings to supabase_auth_admin;

-- Server-only counters. No anon or authenticated grants.
create table if not exists public.api_rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hit_count integer not null default 0,
  primary key (bucket, window_start)
);

alter table public.api_rate_limits enable row level security;
revoke all on public.api_rate_limits from public, anon, authenticated;
grant all on public.api_rate_limits to service_role;

create or replace function public.consume_api_rate_limit(
  p_bucket text,
  p_limit integer,
  p_window_seconds integer default 3600
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_window_start timestamptz;
  v_next_count integer;
begin
  if p_bucket is null or btrim(p_bucket) = '' or p_limit is null or p_limit < 1 then
    return false;
  end if;
  if p_window_seconds is null or p_window_seconds < 60 then
    p_window_seconds := 3600;
  end if;

  v_window_start := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);

  insert into public.api_rate_limits as r (bucket, window_start, hit_count)
  values (p_bucket, v_window_start, 1)
  on conflict (bucket, window_start)
  do update set hit_count = r.hit_count + 1
  returning r.hit_count into v_next_count;

  delete from public.api_rate_limits r2
  where r2.window_start < now() - interval '2 days';

  return v_next_count <= p_limit;
end;
$$;

revoke all on function public.consume_api_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_api_rate_limit(text, integer, integer) to service_role;

-- Shared invite check for a NEW auth user.
create or replace function public.signup_invite_allowed(p_email text, p_invite_token text)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_required boolean;
  v_masters text[];
  v_token text;
begin
  select s.invite_required, s.master_emails
    into v_required, v_masters
  from public.app_launch_settings s
  where s.id = 1;

  if v_required is distinct from true then
    return true;
  end if;

  if p_email is not null and exists (
    select 1
    from unnest(coalesce(v_masters, '{}')) as master_email
    where lower(btrim(master_email)) = lower(btrim(p_email))
  ) then
    return true;
  end if;

  v_token := nullif(btrim(coalesce(p_invite_token, '')), '');
  if v_token is null then
    return false;
  end if;

  return exists (
    select 1
    from public.invite_links invite
    where invite.token = v_token
      and invite.used_at is null
      and invite.revoked_at is null
  );
end;
$$;

revoke all on function public.signup_invite_allowed(text, text) from public, anon, authenticated;
grant execute on function public.signup_invite_allowed(text, text) to supabase_auth_admin, service_role;

-- Before User Created hook. Enable in Dashboard after this migration is applied:
-- Authentication > Hooks > Before User Created > Postgres
-- public.hook_require_founding_invite
create or replace function public.hook_require_founding_invite(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text;
  v_token text;
begin
  v_email := event->'user'->>'email';
  v_token := event->'user'->'user_metadata'->>'invite_token';
  if public.signup_invite_allowed(v_email, v_token) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object(
    'error', jsonb_build_object(
      'http_code', 403,
      'message', 'A valid founding invite is required to create an account.'
    )
  );
end;
$$;

revoke all on function public.hook_require_founding_invite(jsonb) from public, anon, authenticated;
grant execute on function public.hook_require_founding_invite(jsonb) to supabase_auth_admin;
grant usage on schema public to supabase_auth_admin;
grant select on public.invite_links to supabase_auth_admin;

-- Backup check if the Dashboard hook is not on yet. Raising rolls back the new user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.signup_invite_allowed(new.email, new.raw_user_meta_data->>'invite_token') then
    raise exception 'A valid founding invite is required to create an account.';
  end if;
  insert into public.profiles (id, email, created_at)
  values (new.id, new.email, now());
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

-- Review inbox writes stay on the server. Keep the storage upload policy
-- for a signed-in person's own folder.
drop policy if exists review_inbox_insert_own on public.review_inbox;
revoke insert, update, delete on public.review_inbox from public, anon, authenticated;
revoke insert, update, delete on public.dog_review_inbox from public, anon, authenticated;
grant all on public.review_inbox to service_role;
grant all on public.dog_review_inbox to service_role;

-- Pin search_path on the functions the advisor flagged.
alter function public.set_rating_records_updated_at() set search_path = public, pg_temp;
alter function public.guard_profile_last_active() set search_path = public, pg_temp;
alter function public.guard_grade_notice_ack() set search_path = public, pg_temp;
alter function public.barcode_digits(text) set search_path = public, pg_temp;
alter function public.link_empty_barcode(text, text, text, uuid, uuid) set search_path = public, pg_temp;
alter function public.enforce_family_adult_cap() set search_path = public, pg_temp;
