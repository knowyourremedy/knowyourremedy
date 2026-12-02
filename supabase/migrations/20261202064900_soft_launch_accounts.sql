-- Soft-launch accounts. Does not alter rating_records, clean_picks, or review_inbox.

alter table public.profiles
  add column if not exists plan_status text not null default 'trial',
  add column if not exists founding_invite_id uuid,
  add column if not exists plan_granted_at timestamptz,
  add column if not exists terms_accepted_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_plan_status_check'
  ) then
    alter table public.profiles
      add constraint profiles_plan_status_check
      check (plan_status in ('founding_free', 'trial', 'active', 'expired'));
  end if;
end $$;

-- is_founding_member defaults true for every new profile. Promote only the
-- admin row that already existed when this migration was introduced.
update public.profiles
set plan_status = 'founding_free',
    plan_granted_at = coalesce(plan_granted_at, now())
where is_founding_member is true
  and plan_status = 'trial'
  and created_at < timestamptz '2026-12-02 08:00:00+00';

create or replace function public.protect_profile_plan()
returns trigger
language plpgsql
as $$
begin
  if coalesce(auth.role(), '') = 'service_role'
     or coalesce(current_setting('kyr.plan_write', true), '') = '1' then
    return new;
  end if;
  new.plan_status := old.plan_status;
  new.founding_invite_id := old.founding_invite_id;
  new.plan_granted_at := old.plan_granted_at;
  new.is_founding_member := old.is_founding_member;
  new.subscription_tier := old.subscription_tier;
  new.selected_tier_at_signup := old.selected_tier_at_signup;
  if old.terms_accepted_at is not null then
    new.terms_accepted_at := old.terms_accepted_at;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_plan on public.profiles;
create trigger protect_profile_plan
  before update on public.profiles
  for each row
  execute function public.protect_profile_plan();

create table if not exists public.invite_links (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  label text,
  plan_status text not null default 'founding_free',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  used_by uuid references auth.users(id),
  used_by_email text,
  used_at timestamptz,
  revoked_at timestamptz,
  constraint invite_links_plan_status_check check (plan_status in ('founding_free', 'trial', 'active', 'expired'))
);

alter table public.invite_links enable row level security;

create table if not exists public.user_cabinet_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  item_key text not null,
  kind text not null,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, item_key),
  constraint user_cabinet_items_kind_check check (kind in ('product', 'scan'))
);

create index if not exists user_cabinet_items_user_updated_idx
  on public.user_cabinet_items (user_id, updated_at desc);

alter table public.user_cabinet_items enable row level security;

drop policy if exists "Cabinet items are private" on public.user_cabinet_items;
create policy "Cabinet items are private"
  on public.user_cabinet_items
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.user_scan_history (
  user_id uuid not null references auth.users(id) on delete cascade,
  scan_id text not null,
  upc text not null default '',
  scanned_at timestamptz not null default now(),
  payload jsonb not null,
  primary key (user_id, scan_id)
);

create index if not exists user_scan_history_user_scanned_idx
  on public.user_scan_history (user_id, scanned_at desc);

alter table public.user_scan_history enable row level security;

drop policy if exists "Scan history is private" on public.user_scan_history;
create policy "Scan history is private"
  on public.user_scan_history
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace function public.redeem_founding_invite(
  p_token text,
  p_user uuid,
  p_email text,
  p_terms timestamptz
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  link public.invite_links%rowtype;
  existing text;
begin
  select plan_status into existing from public.profiles where id = p_user;
  if existing = 'founding_free' then
    return jsonb_build_object('ok', false, 'reason', 'already');
  end if;

  update public.invite_links
  set used_by = p_user,
      used_by_email = p_email,
      used_at = now()
  where token = p_token
    and used_at is null
    and revoked_at is null
  returning * into link;

  if not found then
    return jsonb_build_object('ok', false);
  end if;

  perform set_config('kyr.plan_write', '1', true);

  insert into public.profiles (
    id, email, plan_status, founding_invite_id, plan_granted_at, terms_accepted_at
  ) values (
    p_user, p_email, 'founding_free', link.id, now(), coalesce(p_terms, now())
  )
  on conflict (id) do update set
    plan_status = 'founding_free',
    founding_invite_id = link.id,
    plan_granted_at = now(),
    terms_accepted_at = coalesce(public.profiles.terms_accepted_at, excluded.terms_accepted_at);

  return jsonb_build_object('ok', true, 'id', link.id);
end;
$$;

revoke all on function public.redeem_founding_invite(text, uuid, text, timestamptz) from public, anon, authenticated;
grant execute on function public.redeem_founding_invite(text, uuid, text, timestamptz) to service_role;

revoke all on public.invite_links from public, anon, authenticated;
grant all on public.invite_links to service_role;

revoke all on public.user_cabinet_items from public, anon;
revoke all on public.user_scan_history from public, anon;
grant select, insert, update, delete on public.user_cabinet_items to authenticated;
grant select, insert, update, delete on public.user_scan_history to authenticated;
