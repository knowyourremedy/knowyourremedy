-- Master Most saved totals and view log. Do not apply until reviewed.
-- Does not change grades, rating_records, or dog catalog grades.
-- The RPC returns only products and brands saved by 10 or more households.
-- It never returns user ids, emails, names, or per-household rows.

create table if not exists public.master_view_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  view text not null,
  viewed_at timestamptz not null default now()
);

alter table public.master_view_log enable row level security;
revoke all on public.master_view_log from public, anon, authenticated;
grant all on public.master_view_log to service_role;

create or replace function public.master_most_saved_rows(p_segment text)
returns table (
  user_id uuid,
  product_id text,
  saved_at timestamptz,
  brand text,
  category text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    item.user_id,
    coalesce(nullif(item.payload->>'id', ''), regexp_replace(item.item_key, '^.*::', '')) as product_id,
    coalesce(link.created_at, item.updated_at) as saved_at,
    coalesce(rating.brand, dog.brand) as brand,
    coalesce(rating.category, dog.category, '') as category
  from public.user_cabinet_items item
  left join public.user_cabinet_profile_links link
    on link.user_id = item.user_id
   and link.item_key = regexp_replace(item.item_key, '^.*::', '')
  left join public.family_profiles profile
    on profile.id = coalesce(
      link.family_profile_id,
      case when item.item_key ~ '^[0-9a-f-]{36}::' then split_part(item.item_key, '::', 1)::uuid else null end
    )
  left join public.rating_records rating
    on rating.id = coalesce(nullif(item.payload->>'id', ''), regexp_replace(item.item_key, '^.*::', ''))
  left join public.dog_catalog_products dog
    on dog.id = regexp_replace(coalesce(nullif(item.payload->>'id', ''), regexp_replace(item.item_key, '^.*::', '')), '^dog:', '')
  where item.kind = 'product'
    and (
      p_segment = 'everyone'
      or (p_segment = 'adults' and coalesce(profile.relationship, 'self') not in ('child', 'dog'))
      or (p_segment = 'kids' and profile.relationship = 'child')
      or (p_segment = 'dogs' and profile.relationship = 'dog')
    );
$$;

create or replace function public.master_most_saved(p_segment text, p_category text)
returns table (
  product_id text,
  households integer,
  households_30d_ago integer,
  change_ready boolean
)
language sql
stable
security definer
set search_path = public
as $$
  with counted as (
    select
      rows.product_id,
      count(distinct rows.user_id)::integer as households,
      count(distinct rows.user_id) filter (where rows.saved_at <= now() - interval '30 days')::integer as households_30d_ago,
      bool_and(rows.saved_at is not null) as change_ready
    from public.master_most_saved_rows(p_segment) rows
    where rows.product_id <> ''
      and (
        p_category = 'all'
        or (p_category = 'vitamins' and lower(rows.category) = 'vitamins')
        or (p_category = 'allergy' and lower(rows.category) in ('allergy', 'allergies'))
        or (p_category = 'sleep' and lower(rows.category) = 'sleep')
        or (p_category = 'more' and lower(rows.category) not in ('vitamins', 'allergy', 'allergies', 'sleep'))
      )
    group by rows.product_id
    having count(distinct rows.user_id) >= 10
  )
  select counted.product_id, counted.households, counted.households_30d_ago, counted.change_ready
  from counted;
$$;

create or replace function public.master_most_saved_brands(p_segment text, p_category text)
returns table (
  brand text,
  households integer,
  households_30d_ago integer,
  change_ready boolean
)
language sql
stable
security definer
set search_path = public
as $$
  with counted as (
    select
      rows.brand,
      count(distinct rows.user_id)::integer as households,
      count(distinct rows.user_id) filter (where rows.saved_at <= now() - interval '30 days')::integer as households_30d_ago,
      bool_and(rows.saved_at is not null) as change_ready
    from public.master_most_saved_rows(p_segment) rows
    where coalesce(rows.brand, '') <> ''
      and (
        p_category = 'all'
        or (p_category = 'vitamins' and lower(rows.category) = 'vitamins')
        or (p_category = 'allergy' and lower(rows.category) in ('allergy', 'allergies'))
        or (p_category = 'sleep' and lower(rows.category) = 'sleep')
        or (p_category = 'more' and lower(rows.category) not in ('vitamins', 'allergy', 'allergies', 'sleep'))
      )
    group by rows.brand
    having count(distinct rows.user_id) >= 10
  )
  select counted.brand, counted.households, counted.households_30d_ago, counted.change_ready
  from counted;
$$;

revoke all on function public.master_most_saved_rows(text) from public, anon, authenticated;
revoke all on function public.master_most_saved(text, text) from public, anon, authenticated;
revoke all on function public.master_most_saved_brands(text, text) from public, anon, authenticated;
grant execute on function public.master_most_saved(text, text) to service_role;
grant execute on function public.master_most_saved_brands(text, text) to service_role;
