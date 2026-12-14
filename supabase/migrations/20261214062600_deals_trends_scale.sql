-- Deal$ scale-up: dedupe deals, fast active lookups, and a daily trends rollup
-- so Master Trends and ranking never scan raw events. Does not alter rating_records.

alter table public.deals add column if not exists updated_at timestamptz not null default now();

create unique index if not exists deals_product_store_uniq
  on public.deals (product_id, lower(btrim(store_name)));

create index if not exists deals_active_partial_idx
  on public.deals (product_id, expires_at)
  where in_stock;

create index if not exists deal_trend_events_created_brin
  on public.deal_trend_events using brin (created_at);

create table if not exists public.deal_trend_daily (
  day date not null,
  kind text not null,
  dim text not null check (dim in ('total', 'product', 'brand', 'category', 'active')),
  value text not null default '',
  count bigint not null default 0,
  primary key (day, kind, dim, value)
);

create index if not exists deal_trend_daily_kind_dim_day_idx
  on public.deal_trend_daily (kind, dim, day desc);

alter table public.deal_trend_daily enable row level security;
revoke all on public.deal_trend_daily from public, anon, authenticated;
grant all on public.deal_trend_daily to service_role;

create or replace function public.deal_trend_rollup()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  d date := (new.created_at at time zone 'America/Los_Angeles')::date;
begin
  insert into public.deal_trend_daily (day, kind, dim, value, count)
  select d, new.kind, x.dim, x.value, 1
  from (values
    ('total', ''),
    ('product', coalesce(new.product_id, '')),
    ('brand', coalesce(new.brand, '')),
    ('category', coalesce(new.category, '')),
    ('active', coalesce(new.active_name, ''))
  ) as x(dim, value)
  where x.dim = 'total' or x.value <> ''
  on conflict (day, kind, dim, value)
  do update set count = public.deal_trend_daily.count + 1;
  return new;
end;
$$;

revoke all on function public.deal_trend_rollup() from public, anon, authenticated;

drop trigger if exists deal_trend_events_rollup on public.deal_trend_events;
create trigger deal_trend_events_rollup
  after insert on public.deal_trend_events
  for each row execute function public.deal_trend_rollup();

-- Master Trends summary over the last p_days days.
create or replace function public.deal_trends_summary(p_days int default 30)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with w as (
    select * from public.deal_trend_daily
    where day >= (now() at time zone 'America/Los_Angeles')::date - greatest(p_days, 1) + 1
  ),
  tops as (
    select dim, jsonb_agg(jsonb_build_object('name', value, 'count', c) order by c desc, value) as items
    from (
      select dim, value, sum(count) as c,
             row_number() over (partition by dim order by sum(count) desc, value) as rn
      from w where kind = 'scan' and dim <> 'total'
      group by dim, value
    ) t where rn <= 20
    group by dim
  )
  select jsonb_build_object(
    'scans', coalesce((select sum(count) from w where kind = 'scan' and dim = 'total'), 0),
    'searches', coalesce((select sum(count) from w where kind = 'search' and dim = 'total'), 0),
    'alternatives', coalesce((select sum(count) from w where kind = 'clean_alternative' and dim = 'total'), 0),
    'dealClicks', coalesce((select sum(count) from w where kind = 'deal_click' and dim = 'total'), 0),
    'products', coalesce((select items from tops where dim = 'product'), '[]'::jsonb),
    'brands', coalesce((select items from tops where dim = 'brand'), '[]'::jsonb),
    'categories', coalesce((select items from tops where dim = 'category'), '[]'::jsonb),
    'actives', coalesce((select items from tops where dim = 'active'), '[]'::jsonb)
  );
$$;

-- Popularity counts per product (scans + deal clicks) for Deal$ ranking.
create or replace function public.deal_product_popularity(p_days int default 30)
returns table (product_id text, count bigint)
language sql
stable
security definer
set search_path = public
as $$
  select value as product_id, sum(count)::bigint as count
  from public.deal_trend_daily
  where dim = 'product'
    and kind in ('scan', 'deal_click')
    and day >= (now() at time zone 'America/Los_Angeles')::date - greatest(p_days, 1) + 1
  group by value;
$$;

-- Raw events are only needed short term; call this from a scheduled job.
create or replace function public.deal_trend_events_prune(p_keep_days int default 90)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare n bigint;
begin
  delete from public.deal_trend_events
  where created_at < now() - make_interval(days => greatest(p_keep_days, 7));
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.deal_trends_summary(int) from public, anon, authenticated;
revoke all on function public.deal_product_popularity(int) from public, anon, authenticated;
revoke all on function public.deal_trend_events_prune(int) from public, anon, authenticated;
grant execute on function public.deal_trends_summary(int) to service_role;
grant execute on function public.deal_product_popularity(int) to service_role;
grant execute on function public.deal_trend_events_prune(int) to service_role;
