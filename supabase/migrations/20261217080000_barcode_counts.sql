-- Pack count labels for barcodes already stored on a catalog row.
-- Data only. Shoppers do not see this column.
-- Not applied until Brandon says so.

alter table public.rating_records
  add column if not exists "barcodeCounts" jsonb;

alter table public.rating_records
  drop constraint if exists rating_records_barcode_counts_object;

alter table public.rating_records
  add constraint rating_records_barcode_counts_object
  check ("barcodeCounts" is null or jsonb_typeof("barcodeCounts") = 'object');

comment on column public.rating_records."barcodeCounts" is
  'Data only. Maps each barcode token on the row to its count label, e.g. {"305730150200":"24 tablets"}. Not shown to shoppers.';

create or replace function public.append_barcode_with_count(
  row_id text,
  code text,
  count_label text
) returns text
language plpgsql
security invoker
set search_path = public
as $$
declare
  digits text;
  target_barcode text;
  taken boolean;
begin
  if code is null or code !~ '^[0-9]+$' or char_length(code) not in (8, 12, 13, 14) then
    return 'bad_code';
  end if;
  digits := public.barcode_digits(code);
  if digits is null then
    return 'bad_code';
  end if;
  if count_label is null or btrim(count_label) = '' then
    return 'no_count';
  end if;

  -- One code at a time, even when no row holds it yet.
  perform pg_advisory_xact_lock(hashtextextended(digits, 0));

  select barcode
    into target_barcode
    from public.rating_records
   where id = append_barcode_with_count.row_id
   for update;
  if not found then
    return 'no_row';
  end if;

  perform id
    from public.rating_records
   where exists (
     select 1
       from regexp_split_to_table(coalesce(barcode, ''), '\s+') as token
      where public.barcode_digits(token) = digits
   )
   order by id
   for update;

  select exists (
    select 1
      from public.rating_records
     where exists (
       select 1
         from regexp_split_to_table(coalesce(barcode, ''), '\s+') as token
        where public.barcode_digits(token) = digits
     )
  ) into taken;
  if taken then
    return 'already_present';
  end if;

  select barcode
    into target_barcode
    from public.rating_records
   where id = append_barcode_with_count.row_id;

  if target_barcode is null or btrim(target_barcode) = '' then
    update public.rating_records
       set barcode = code,
           "barcodeCounts" = coalesce("barcodeCounts", '{}'::jsonb)
             || jsonb_build_object(code, btrim(count_label))
     where id = append_barcode_with_count.row_id;
    return 'filled';
  end if;

  update public.rating_records
     set barcode = btrim(barcode) || ' ' || code,
         "barcodeCounts" = coalesce("barcodeCounts", '{}'::jsonb)
           || jsonb_build_object(code, btrim(count_label))
   where id = append_barcode_with_count.row_id;
  return 'appended';
end;
$$;

create or replace function public.set_barcode_count(
  row_id text,
  code text,
  count_label text
) returns text
language plpgsql
security invoker
set search_path = public
as $$
declare
  digits text;
  stored text;
  patch jsonb;
begin
  if code is null or code !~ '^[0-9]+$' or char_length(code) not in (8, 12, 13, 14) then
    return 'bad_code';
  end if;
  digits := public.barcode_digits(code);
  if digits is null then
    return 'bad_code';
  end if;
  if count_label is null or btrim(count_label) = '' then
    return 'no_count';
  end if;

  select barcode
    into stored
    from public.rating_records
   where id = set_barcode_count.row_id
   for update;
  if not found then
    return 'no_row';
  end if;

  select jsonb_object_agg(token, btrim(count_label))
    into patch
    from regexp_split_to_table(coalesce(stored, ''), '\s+') as token
   where public.barcode_digits(token) = digits;
  if patch is null then
    return 'not_on_row';
  end if;

  update public.rating_records
     set "barcodeCounts" = coalesce("barcodeCounts", '{}'::jsonb) || patch
   where id = set_barcode_count.row_id;
  return 'set';
end;
$$;

revoke all on function public.append_barcode_with_count(text, text, text) from public, anon, authenticated;
revoke all on function public.set_barcode_count(text, text, text) from public, anon, authenticated;
grant execute on function public.append_barcode_with_count(text, text, text) to service_role;
grant execute on function public.set_barcode_count(text, text, text) to service_role;
