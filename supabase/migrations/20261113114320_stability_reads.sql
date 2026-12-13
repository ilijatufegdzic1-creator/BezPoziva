alter table public.appointments
  add column if not exists phone_key text;

create or replace function public.set_appointment_phone_key()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  digits text := regexp_replace(coalesce(new.phone, ''), '[^0-9]', '', 'g');
begin
  if digits = '' then
    new.phone_key := btrim(coalesce(new.phone, ''));
  elsif digits like '381%' and length(digits) > 3 then
    new.phone_key := '0' || substr(digits, 4);
  else
    new.phone_key := digits;
  end if;
  return new;
end;
$$;

drop trigger if exists appointments_phone_key on public.appointments;
create trigger appointments_phone_key
before insert or update of phone on public.appointments
for each row execute function public.set_appointment_phone_key();

update public.appointments
set phone = phone
where phone_key is null;

create index if not exists appointments_workspace_phone_key_idx
  on public.appointments (workspace_id, phone_key);

create index if not exists appointments_workspace_start_active_idx
  on public.appointments (workspace_id, start_time)
  where status <> 'cancelled';

create or replace function public.price_amount(p_price text)
returns numeric
language sql
immutable
set search_path = public
as $$
  with compact as (
    select replace(
      btrim(regexp_replace(btrim(coalesce(p_price, '')), '\s*(RSD|EUR)\s*$', '', 'i')),
      ' ',
      ''
    ) as value
  )
  select case
    when value ~ '^\d{1,3}(\.\d{3})+$' then replace(value, '.', '')::numeric
    when value like '%,%' and value like '%.%' then replace(replace(value, '.', ''), ',', '.')::numeric
    when value like '%,%' then replace(value, ',', '.')::numeric
    when value ~ '^[0-9]+(\.[0-9]+)?$' then value::numeric
    else 0
  end
  from compact;
$$;

create or replace function public.price_currency(p_price text)
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when btrim(coalesce(p_price, '')) ~* 'EUR\s*$' then 'EUR'
    else 'RSD'
  end;
$$;

create or replace function public.workspace_week_stats(
  p_workspace_id uuid,
  p_from date,
  p_to date,
  p_staff_id uuid default null,
  p_weekly boolean default false
)
returns jsonb
language sql
stable
set search_path = public
as $$
  with bounds as (
    select
      (p_from::timestamp at time zone 'Europe/Belgrade') as start_at,
      ((p_to + 1)::timestamp at time zone 'Europe/Belgrade') as end_at
  ),
  appts as (
    select
      a.id,
      a.staff_id,
      a.service_id,
      (a.start_time at time zone 'Europe/Belgrade')::date as day,
      (
        a.status = 'completed'
        or (a.status = 'confirmed' and a.start_time < now())
      ) as showed,
      a.status = 'no_show' as no_show
    from public.appointments a
    cross join bounds b
    where a.workspace_id = p_workspace_id
      and a.status <> 'cancelled'
      and a.start_time >= b.start_at
      and a.start_time < b.end_at
      and (p_staff_id is null or a.staff_id = p_staff_id)
  ),
  lines as (
    select
      ap.id,
      ap.staff_id,
      ap.day,
      ap.showed,
      ap.no_show,
      coalesce(link.service_id, ap.service_id) as service_id,
      case
        when ap.showed then public.price_amount(s.price)
        else 0
      end as amount,
      case
        when ap.showed then public.price_currency(s.price)
        else 'RSD'
      end as currency
    from appts ap
    left join lateral (
      select aps.service_id
      from public.appointment_services aps
      where aps.appointment_id = ap.id
    ) link on true
    left join public.services s
      on s.id = coalesce(link.service_id, ap.service_id)
  ),
  bucketed as (
    select
      case
        when p_weekly then date_trunc('week', day::timestamp)::date
        else day
      end as bucket,
      id,
      staff_id,
      service_id,
      showed,
      no_show,
      amount,
      currency
    from lines
  )
  select jsonb_build_object(
    'days', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'date', to_char(bucket, 'YYYY-MM-DD'),
          'reservations', reservations,
          'rsd', rsd,
          'eur', eur
        )
        order by bucket
      )
      from (
        select
          bucket,
          count(distinct id)::int as reservations,
          coalesce(sum(amount) filter (where currency = 'RSD'), 0) as rsd,
          coalesce(sum(amount) filter (where currency = 'EUR'), 0) as eur
        from bucketed
        group by bucket
      ) day_rows
    ), '[]'::jsonb),
    'services', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', service_id,
          'reservations', reservations,
          'showed_up', showed_up,
          'no_show', no_show,
          'rsd', rsd,
          'eur', eur
        )
      )
      from (
        select
          service_id,
          count(*)::int as reservations,
          count(*) filter (where showed)::int as showed_up,
          count(*) filter (where no_show)::int as no_show,
          coalesce(sum(amount) filter (where currency = 'RSD'), 0) as rsd,
          coalesce(sum(amount) filter (where currency = 'EUR'), 0) as eur
        from bucketed
        where service_id is not null
        group by service_id
      ) service_rows
    ), '[]'::jsonb),
    'employees', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', staff_id,
          'reservations', reservations,
          'showed_up', showed_up,
          'no_show', no_show,
          'rsd', rsd,
          'eur', eur
        )
      )
      from (
        select
          staff_id,
          count(distinct id)::int as reservations,
          count(distinct id) filter (where showed)::int as showed_up,
          count(distinct id) filter (where no_show)::int as no_show,
          coalesce(sum(amount) filter (where currency = 'RSD'), 0) as rsd,
          coalesce(sum(amount) filter (where currency = 'EUR'), 0) as eur
        from bucketed
        group by staff_id
      ) employee_rows
    ), '[]'::jsonb),
    'showed_up', coalesce((
      select count(distinct id) filter (where showed)::int from bucketed
    ), 0),
    'no_show', coalesce((
      select count(distinct id) filter (where no_show)::int from bucketed
    ), 0)
  );
$$;

create or replace function public.book_appointment(
  p_id uuid,
  p_workspace_id uuid,
  p_client_name text,
  p_phone text,
  p_email text,
  p_service_id uuid,
  p_service_ids uuid[],
  p_staff_id uuid,
  p_start timestamptz,
  p_end timestamptz,
  p_note text,
  p_candidate_ids uuid[]
)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_assigned integer;
  v_unassigned integer;
  v_candidates integer;
begin
  if exists (select 1 from public.appointments where id = p_id) then
    return;
  end if;

  perform pg_advisory_xact_lock(hashtext(p_workspace_id::text));

  perform 1
  from public.appointments
  where workspace_id = p_workspace_id
    and status not in ('cancelled', 'no_show')
    and start_time < p_end
    and end_time > p_start
  for update;

  select
    count(distinct staff_id) filter (where staff_id = any (p_candidate_ids)),
    count(*) filter (where staff_id is null)
  into v_assigned, v_unassigned
  from public.appointments
  where workspace_id = p_workspace_id
    and status not in ('cancelled', 'no_show')
    and start_time < p_end
    and end_time > p_start;

  v_candidates := coalesce(array_length(p_candidate_ids, 1), 0);

  if p_staff_id is not null and not (p_staff_id = any (p_candidate_ids)) then
    raise exception 'slot_taken' using errcode = 'P0001';
  end if;

  if v_candidates - coalesce(v_assigned, 0) - coalesce(v_unassigned, 0) <= 0 then
    raise exception 'slot_taken' using errcode = 'P0001';
  end if;

  if p_staff_id is not null and exists (
    select 1
    from public.appointments
    where workspace_id = p_workspace_id
      and staff_id = p_staff_id
      and status not in ('cancelled', 'no_show')
      and start_time < p_end
      and end_time > p_start
  ) then
    raise exception 'slot_taken' using errcode = 'P0001';
  end if;

  insert into public.appointments (
    id,
    workspace_id,
    client_name,
    phone,
    email,
    service_id,
    staff_id,
    start_time,
    end_time,
    note,
    status
  ) values (
    p_id,
    p_workspace_id,
    p_client_name,
    p_phone,
    p_email,
    p_service_id,
    p_staff_id,
    p_start,
    p_end,
    p_note,
    'pending'
  );

  insert into public.appointment_services (appointment_id, service_id, sort_order)
  select p_id, item.service_id, (item.ord - 1)::integer
  from unnest(p_service_ids) with ordinality as item(service_id, ord);
end;
$$;

drop function if exists public.list_clients(uuid, text, integer, integer);

create function public.list_clients(
  p_workspace_id uuid,
  p_query text default '',
  p_limit integer default 10,
  p_offset integer default 0
)
returns table (
  phone text,
  names text[],
  emails text[],
  reserved integer,
  showed_up integer,
  no_show integer,
  last_start timestamptz,
  service_name text,
  avg_days integer,
  days_since integer,
  has_more boolean
)
language plpgsql
stable
set search_path = public
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 10), 50));
  v_offset integer := greatest(0, coalesce(p_offset, 0));
  v_q text := lower(btrim(coalesce(p_query, '')));
  v_digits text := regexp_replace(coalesce(p_query, ''), '[^0-9]', '', 'g');
  v_cutoff date := (timezone('Europe/Belgrade', now()))::date - interval '6 months';
  v_today date := (timezone('Europe/Belgrade', now()))::date;
begin
  if v_digits like '381%' and length(v_digits) > 3 then
    v_digits := '0' || substr(v_digits, 4);
  end if;

  v_q := replace(replace(v_q, '%', ''), '_', '');

  return query
  with matched as (
    select distinct a.phone_key
    from public.appointments a
    where a.workspace_id = p_workspace_id
      and coalesce(a.phone_key, '') <> ''
      and (
        v_q = ''
        or lower(coalesce(a.client_name, '')) like '%' || v_q || '%'
        or lower(a.phone_key) like '%' || v_q || '%'
        or (v_digits <> '' and a.phone_key like '%' || v_digits || '%')
      )
  ),
  normalized as (
    select
      a.id,
      a.client_name,
      a.email,
      a.status,
      a.start_time,
      a.service_id,
      a.phone_key
    from public.appointments a
    join matched m on m.phone_key = a.phone_key
    where a.workspace_id = p_workspace_id
      and coalesce(a.phone_key, '') <> ''
  ),
  grouped as (
    select
      n.phone_key,
      array_agg(
        distinct coalesce(nullif(btrim(n.client_name), ''), 'Klijent')
      ) as names,
      coalesce(
        array_remove(array_agg(distinct nullif(btrim(n.email), '')), null),
        array[]::text[]
      ) as emails,
      count(*)::integer as reserved,
      count(*) filter (
        where n.status = 'completed'
           or (n.status = 'confirmed' and n.start_time < now())
      )::integer as showed_up,
      count(*) filter (where n.status = 'no_show')::integer as no_show,
      (array_agg(n.id order by n.start_time desc))[1] as last_id,
      (array_agg(n.service_id order by n.start_time desc))[1] as last_service_id,
      min(n.start_time) as first_start,
      max(n.start_time) as last_start
    from normalized n
    group by n.phone_key
  ),
  enriched as (
    select
      g.phone_key,
      g.names,
      g.emails,
      g.reserved,
      g.showed_up,
      g.no_show,
      g.last_start,
      coalesce(
        nullif((
          select string_agg(s.name, ' + ' order by aps.sort_order)
          from public.appointment_services aps
          join public.services s on s.id = aps.service_id
          where aps.appointment_id = g.last_id
        ), ''),
        (select s.name from public.services s where s.id = g.last_service_id),
        'Usluga'
      ) as service_name,
      case
        when g.reserved >= 2 then round(
          (
            (timezone('Europe/Belgrade', g.last_start))::date
            - (timezone('Europe/Belgrade', g.first_start))::date
          )::numeric / (g.reserved - 1)
        )::integer
        else null
      end as avg_days,
      greatest(
        0,
        v_today - (timezone('Europe/Belgrade', g.last_start))::date
      ) as days_since
    from grouped g
    where (timezone('Europe/Belgrade', g.last_start))::date >= v_cutoff
  ),
  page as (
    select
      e.phone_key,
      e.names,
      e.emails,
      e.reserved,
      e.showed_up,
      e.no_show,
      e.last_start,
      e.service_name,
      e.avg_days,
      e.days_since
    from enriched e
    order by e.no_show desc, e.names[1], e.phone_key
    limit v_limit + 1
    offset v_offset
  )
  select
    p.phone_key,
    p.names,
    p.emails,
    p.reserved,
    p.showed_up,
    p.no_show,
    p.last_start,
    p.service_name,
    p.avg_days,
    p.days_since,
    (select count(*) from page) > v_limit
  from page p
  limit v_limit;
end;
$$;

revoke all on function public.price_amount(text) from public, anon, authenticated;
revoke all on function public.price_currency(text) from public, anon, authenticated;
revoke all on function public.workspace_week_stats(uuid, date, date, uuid, boolean) from public, anon, authenticated;
revoke all on function public.book_appointment(uuid, uuid, text, text, text, uuid, uuid[], uuid, timestamptz, timestamptz, text, uuid[]) from public, anon, authenticated;
revoke all on function public.list_clients(uuid, text, integer, integer) from public, anon, authenticated;
revoke all on function public.set_appointment_phone_key() from public, anon, authenticated;

grant execute on function public.price_amount(text) to postgres, service_role;
grant execute on function public.price_currency(text) to postgres, service_role;
grant execute on function public.workspace_week_stats(uuid, date, date, uuid, boolean) to postgres, service_role;
grant execute on function public.book_appointment(uuid, uuid, text, text, text, uuid, uuid[], uuid, timestamptz, timestamptz, text, uuid[]) to postgres, service_role;
grant execute on function public.list_clients(uuid, text, integer, integer) to postgres, service_role;
grant execute on function public.set_appointment_phone_key() to postgres, service_role;
