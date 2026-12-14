-- Column-limited profile writes. Do not apply until reviewed.
-- A signed-in person keeps UPDATE on the columns the app itself writes.
-- Plan and membership columns stay with the service role.

revoke insert, update on public.profiles from public, anon, authenticated;

do $$
declare
  wanted text[] := array[
    'date_of_birth',
    'is_guardian',
    'terms_agreed_at',
    'terms_version',
    'privacy_agreed_at',
    'privacy_version',
    'last_active_at',
    'deal_zip'
  ];
  col text;
  grant_list text := '';
begin
  foreach col in array wanted loop
    if exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'profiles'
        and column_name = col
    ) then
      grant_list := grant_list || case when grant_list = '' then '' else ', ' end || quote_ident(col);
    end if;
  end loop;
  if grant_list <> '' then
    execute format('grant update (%s) on public.profiles to authenticated', grant_list);
  end if;
end $$;

drop policy if exists "Users can insert their own profile" on public.profiles;
drop policy if exists "Users can update their own profile" on public.profiles;
drop policy if exists profiles_update_own on public.profiles;

create policy profiles_update_own
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

create or replace function public.protect_profile_plan()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  claims text := current_setting('request.jwt.claims', true);
  jwt_role text := '';
  locked text[] := array[
    'plan_status',
    'subscription_tier',
    'is_founding_member',
    'founding_invite_id',
    'plan_granted_at',
    'subscription_started_at',
    'selected_tier_at_signup'
  ];
  key text;
begin
  begin
    if claims is not null and claims <> '' then
      jwt_role := claims::json->>'role';
    end if;
  exception
    when others then
      jwt_role := '';
  end;

  if coalesce(auth.role(), '') = 'service_role'
     or jwt_role = 'service_role'
     or coalesce(current_setting('kyr.plan_write', true), '') = '1' then
    return new;
  end if;

  foreach key in array locked loop
    if (to_jsonb(new) -> key) is distinct from (to_jsonb(old) -> key) then
      raise exception 'plan fields are not client writable'
        using errcode = '42501';
    end if;
  end loop;

  if old.terms_accepted_at is not null
     and new.terms_accepted_at is distinct from old.terms_accepted_at then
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

revoke insert, update, delete on public.rating_records from public, anon, authenticated;
revoke insert, update, delete on public.clean_picks from public, anon, authenticated;

revoke insert, update, delete on public.review_inbox from public, anon;
revoke update, delete on public.review_inbox from authenticated;
grant insert on public.review_inbox to authenticated;

do $$
begin
  if to_regclass('public.family_profiles') is not null then
    execute 'revoke insert, update, delete, select on public.family_profiles from anon';
    execute 'grant select, insert, update, delete on public.family_profiles to authenticated';
  end if;
end $$;

do $$
declare
  sig regprocedure;
begin
  for sig in
    select p.oid::regprocedure
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('handle_new_user', 'rls_auto_enable', 'protect_profile_plan')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', sig);
  end loop;
end $$;
