-- Client list sorting: 'recent' (newest last visit first) or 'rewards'
-- (most loyalty points first, empty when the program is off).

drop function if exists public.list_clients(uuid, text, integer, integer);

create function public.list_clients(
  p_workspace_id uuid,
  p_query text default '',
  p_limit integer default 10,
  p_offset integer default 0,
  p_sort text default 'recent'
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
security definer
set search_path = public
as $$
declare
  v_limit integer := greatest(1, least(coalesce(p_limit, 10), 50));
  v_offset integer := greatest(0, coalesce(p_offset, 0));
  v_q text := lower(btrim(coalesce(p_query, '')));
  v_digits text := regexp_replace(coalesce(p_query, ''), '[^0-9]', '', 'g');
  v_cutoff date := (timezone('Europe/Belgrade', now()))::date - interval '6 months';
  v_today date := (timezone('Europe/Belgrade', now()))::date;
  v_sort text := case when p_sort = 'rewards' then 'rewards' else 'recent' end;
begin
  if v_digits like '381%' and length(v_digits) > 3 then
    v_digits := '0' || substr(v_digits, 4);
  end if;

  v_q := replace(replace(v_q, '%', ''), '_', '');

  return query
  with normalized as (
    select
      a.id,
      a.client_name,
      a.email,
      a.status,
      a.start_time,
      a.service_id,
      case
        when d.digits = '' then btrim(coalesce(a.phone, ''))
        when d.digits like '381%' and length(d.digits) > 3 then '0' || substr(d.digits, 4)
        else d.digits
      end as phone_key
    from public.appointments a
    cross join lateral (
      select regexp_replace(coalesce(a.phone, ''), '[^0-9]', '', 'g') as digits
    ) d
    where a.workspace_id = p_workspace_id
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
    where n.phone_key <> ''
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
      and (
        v_q = ''
        or exists (
          select 1
          from unnest(g.names) as name_item
          where lower(name_item) like '%' || v_q || '%'
        )
        or lower(g.phone_key) like '%' || v_q || '%'
        or (v_digits <> '' and g.phone_key like '%' || v_digits || '%')
      )
  ),
  loyalty as (
    select cl.phone_key, cl.points
    from public.client_loyalty(
      p_workspace_id,
      case
        when v_sort = 'rewards' then (
          select coalesce(array_agg(e2.phone_key), array[]::text[])
          from enriched e2
        )
        else array[]::text[]
      end
    ) cl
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
    left join loyalty l on l.phone_key = e.phone_key
    order by
      case when v_sort = 'rewards' then coalesce(l.points, 0) end desc nulls last,
      e.last_start desc,
      e.phone_key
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

revoke all on function public.list_clients(uuid, text, integer, integer, text) from public;
revoke all on function public.list_clients(uuid, text, integer, integer, text) from anon, authenticated;
grant execute on function public.list_clients(uuid, text, integer, integer, text) to postgres, service_role;
