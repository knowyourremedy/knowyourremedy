-- Proposed and completed barcode fills. Does not change grades or verdicts.
-- A barcode is written only while the target row's barcode is empty,
-- and only when no other row already has that code.
-- Not applied until Brandon says so.

create or replace function public.barcode_digits(raw text)
returns text
language sql
immutable
as $$
  select nullif(ltrim(regexp_replace(coalesce(raw, ''), '[^0-9]', '', 'g'), '0'), '');
$$;

create table if not exists public.barcode_link_proposals (
  id uuid primary key default gen_random_uuid(),
  scanned_code text not null,
  candidate_row_ids jsonb not null,
  candidate_key text not null default '',
  match_results jsonb not null,
  reason text not null,
  label_title text,
  front_photo_path text,
  ingredients_photo_path text,
  facts_photo_path text,
  missing_photos jsonb not null default '[]'::jsonb,
  user_id uuid,
  status text not null default 'pending',
  decided_by uuid,
  decided_at timestamptz,
  reject_reason text,
  created_at timestamptz not null default now(),
  constraint barcode_link_proposals_status_check
    check (status in ('pending', 'approved', 'rejected')),
  constraint barcode_link_proposals_candidates_check
    check (
      jsonb_typeof(candidate_row_ids) = 'array'
      and jsonb_array_length(candidate_row_ids) between 1 and 2
    )
);

create index if not exists barcode_link_proposals_status_idx
  on public.barcode_link_proposals (status);

create unique index if not exists barcode_link_proposals_pending_key_idx
  on public.barcode_link_proposals (scanned_code, candidate_key)
  where status = 'pending';

create table if not exists public.barcode_link_log (
  id uuid primary key default gen_random_uuid(),
  row_id text not null,
  barcode text not null,
  source text not null,
  proposal_id uuid references public.barcode_link_proposals (id),
  user_id uuid,
  created_at timestamptz not null default now(),
  constraint barcode_link_log_source_check
    check (source in ('auto', 'master_approved'))
);

alter table public.barcode_link_proposals enable row level security;
alter table public.barcode_link_log enable row level security;

revoke all on public.barcode_link_proposals from public, anon, authenticated;
revoke all on public.barcode_link_log from public, anon, authenticated;
grant all on public.barcode_link_proposals to service_role;
grant all on public.barcode_link_log to service_role;

create or replace function public.link_empty_barcode(
  row_id text,
  code text,
  link_source text,
  proposal uuid,
  actor uuid
) returns boolean
language plpgsql
security invoker
as $$
declare
  wrote integer;
begin
  if link_source not in ('auto', 'master_approved') then
    return false;
  end if;
  if code !~ '^[0-9]+$' then
    return false;
  end if;
  if char_length(code) not in (8, 12, 13, 14) then
    return false;
  end if;
  if public.barcode_digits(code) is null then
    return false;
  end if;
  update public.rating_records
     set barcode = code
   where id = row_id
     and (barcode is null or btrim(barcode) = '')
     and not exists (
       select 1
         from public.rating_records other
         cross join lateral regexp_split_to_table(coalesce(other.barcode, ''), '\s+') as token
        where other.id <> row_id
          and public.barcode_digits(token) = public.barcode_digits(code)
     );
  get diagnostics wrote = row_count;
  if wrote <> 1 then
    return false;
  end if;
  insert into public.barcode_link_log (row_id, barcode, source, proposal_id, user_id)
  values (row_id, code, link_source, proposal, actor);
  return true;
end;
$$;

revoke all on function public.barcode_digits(text) from public, anon, authenticated;
revoke all on function public.link_empty_barcode(text, text, text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.barcode_digits(text) to service_role;
grant execute on function public.link_empty_barcode(text, text, text, uuid, uuid) to service_role;

create table if not exists public.barcode_link_reads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  scanned_code text not null,
  brand text not null default '',
  product_name text not null default '',
  count_text text not null default '',
  form text not null default '',
  actives jsonb not null default '[]'::jsonb,
  inactives jsonb not null default '[]'::jsonb,
  front_photo_path text,
  ingredients_photo_path text,
  facts_photo_path text,
  missing_photos jsonb not null default '[]'::jsonb,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists barcode_link_reads_user_idx
  on public.barcode_link_reads (user_id, expires_at);

alter table public.barcode_link_reads enable row level security;
revoke all on public.barcode_link_reads from public, anon, authenticated;
grant all on public.barcode_link_reads to service_role;
