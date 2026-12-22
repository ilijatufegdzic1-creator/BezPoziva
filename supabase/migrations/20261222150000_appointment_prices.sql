-- The price of a service is kept with the appointment it was booked for.
--
-- Until now the statistics, an employee's earnings, a client's card and the
-- loyalty points all used today's price list, so a new price also changed
-- the months behind it.
--
-- The database fills the price itself, whoever adds the appointment (the
-- client, the salon, the demo calendars): the price the client saw, with the
-- promotion that was running. It then stays, also when the appointment is
-- moved. Appointments from before this get today's price: what they really
-- cost was never written down.

begin;

alter table public.appointment_services
  add column if not exists price text;

comment on column public.appointment_services.price is
  'Price when the appointment was made, promotion included, as in services.price.';

-- The same rule as promoPriceFor in src/lib/booking.ts: the promotion is on
-- when it is neither paused nor past its last day, and a deal without
-- weekdays holds every day.
create or replace function public.set_appointment_service_price()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  select coalesce(
    case
      when coalesce(ss.promo_paused, false) then null
      when ss.promo_expires_on
        < (timezone('Europe/Belgrade', now()))::date then null
      when cardinality(pd.weekdays) > 0
        and not (
          extract(dow from timezone('Europe/Belgrade', a.start_time))::int
          = any (pd.weekdays)
        ) then null
      else nullif(btrim(pd.price), '')
    end,
    s.price
  )
  into new.price
  from public.appointments a
  join public.services s on s.id = new.service_id
  left join public.site_settings ss on ss.workspace_id = a.workspace_id
  left join public.promo_deals pd
    on pd.workspace_id = a.workspace_id and pd.service_id = s.id
  where a.id = new.appointment_id;
  return new;
end;
$$;

revoke all on function public.set_appointment_service_price() from public;
revoke all on function public.set_appointment_service_price() from anon, authenticated;

create or replace trigger appointment_services_price
before insert on public.appointment_services
for each row
when (new.price is null)
execute function public.set_appointment_service_price();

update public.appointment_services aps
set price = s.price
from public.services s
where s.id = aps.service_id
  and aps.price is null;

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
set search_path to 'public'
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
        when ap.showed then public.price_amount(coalesce(link.price, s.price))
        else 0
      end as amount,
      case
        when ap.showed then public.price_currency(coalesce(link.price, s.price))
        else 'RSD'
      end as currency
    from appts ap
    left join lateral (
      select aps.service_id, aps.price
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

create or replace function public.client_loyalty(
  p_workspace_id uuid,
  p_phone_keys text[]
)
returns table (
  phone_key text,
  points integer,
  goal integer,
  redeemed_count integer,
  last_redeemed_at timestamptz,
  last_reward_text text
)
language sql
stable
set search_path to 'public'
as $$
  with cfg as (
    select
      ss.loyalty_starts_on as starts_on,
      ss.loyalty_ends_on as ends_on,
      ss.loyalty_money_per_point as rate,
      ss.loyalty_currency as currency,
      ss.loyalty_points_goal as goal
    from public.site_settings ss
    where ss.workspace_id = p_workspace_id
      and ss.loyalty_enabled
      and ss.loyalty_money_per_point > 0
      and ss.loyalty_points_goal is not null
  ),
  keys as (
    select distinct key_item as phone_key
    from unnest(p_phone_keys) as key_item
    where coalesce(key_item, '') <> ''
  ),
  visits as (
    select a.id, a.phone_key, a.service_id
    from public.appointments a
    cross join cfg c
    where a.workspace_id = p_workspace_id
      and a.phone_key = any (p_phone_keys)
      and (
        a.status = 'completed'
        or (a.status = 'confirmed' and a.start_time < now())
      )
      and (
        c.starts_on is null
        or (a.start_time at time zone 'Europe/Belgrade')::date >= c.starts_on
      )
      and (
        c.ends_on is null
        or (a.start_time at time zone 'Europe/Belgrade')::date <= c.ends_on
      )
  ),
  spend as (
    select
      v.phone_key,
      coalesce(
        sum(public.price_amount(coalesce(link.price, s.price)))
          filter (where public.price_currency(coalesce(link.price, s.price)) = c.currency),
        0
      ) as total
    from visits v
    cross join cfg c
    left join lateral (
      select aps.service_id, aps.price
      from public.appointment_services aps
      where aps.appointment_id = v.id
    ) link on true
    left join public.services s
      on s.id = coalesce(link.service_id, v.service_id)
    group by v.phone_key
  ),
  used as (
    select
      r.phone_key,
      sum(r.points_used)::integer as points_used,
      count(*)::integer as redeemed_count,
      max(r.redeemed_at) as last_redeemed_at,
      (array_agg(r.reward_text order by r.redeemed_at desc))[1] as last_reward_text
    from public.loyalty_redemptions r
    cross join cfg c
    where r.workspace_id = p_workspace_id
      and r.phone_key = any (p_phone_keys)
      and (
        c.starts_on is null
        or (r.redeemed_at at time zone 'Europe/Belgrade')::date >= c.starts_on
      )
    group by r.phone_key
  )
  select
    k.phone_key,
    greatest(
      0,
      floor(coalesce(sp.total, 0) / c.rate)::integer - coalesce(u.points_used, 0)
    )::integer as points,
    c.goal,
    coalesce(u.redeemed_count, 0)::integer as redeemed_count,
    u.last_redeemed_at,
    u.last_reward_text
  from keys k
  cross join cfg c
  left join spend sp on sp.phone_key = k.phone_key
  left join used u on u.phone_key = k.phone_key;
$$;

-- A guest's copy of a demo salon keeps the prices of its appointments.
create or replace function public.copy_workspace_content(
  p_src uuid,
  p_dest uuid,
  p_catalog boolean,
  p_demo_data boolean
)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  src uuid := p_src;
  dest uuid := p_dest;
begin
  insert into public.site_settings (
    workspace_id, background, accent, hero_path, heading_font, body_font,
    promo_path, promo_text, promo_expires_on, contact_phone, address,
    salon_name, contact_email, allow_multi_service, daily_review_on,
    about_text, about_visible, about_team_visible,
    loyalty_enabled, loyalty_starts_on, loyalty_ends_on,
    loyalty_money_per_point, loyalty_currency, loyalty_points_goal, loyalty_reward,
    loyalty_title, loyalty_text,
    updated_at
  )
  select
    dest, background, accent, hero_path, heading_font, body_font,
    promo_path, promo_text, promo_expires_on, contact_phone, address,
    salon_name, contact_email, allow_multi_service, null,
    about_text, about_visible, about_team_visible,
    loyalty_enabled, loyalty_starts_on, loyalty_ends_on,
    loyalty_money_per_point, loyalty_currency, loyalty_points_goal, loyalty_reward,
    loyalty_title, loyalty_text,
    now()
  from public.site_settings
  where workspace_id = src;

  insert into public.salon_hours (workspace_id, day, enabled, start_time, end_time)
  select dest, day, enabled, start_time, end_time
  from public.salon_hours
  where workspace_id = src;

  if p_demo_data then
    insert into public.salon_closed_days (workspace_id, closed_date, created_at)
    select dest, closed_date, created_at
    from public.salon_closed_days
    where workspace_id = src;
  end if;

  drop table if exists pg_temp._service_map;
  create temp table _service_map (
    old_id uuid primary key,
    new_id uuid not null
  ) on commit drop;

  drop table if exists pg_temp._employee_map;
  create temp table _employee_map (
    old_id uuid primary key,
    new_id uuid not null
  ) on commit drop;

  if p_catalog then
    insert into public.service_categories (workspace_id, name, sort_order)
    select dest, name, sort_order
    from public.service_categories
    where workspace_id = src;

    insert into _service_map (old_id, new_id)
    select id, gen_random_uuid()
    from public.services
    where workspace_id = src;

    insert into public.services (
      id, workspace_id, name, duration, price, sort_order, category, details, created_at
    )
    select m.new_id, dest, s.name, s.duration, s.price, s.sort_order, s.category, s.details, now()
    from public.services s
    join _service_map m on m.old_id = s.id;

    insert into _employee_map (old_id, new_id)
    select id, gen_random_uuid()
    from public.employees
    where workspace_id = src;

    insert into public.employees (
      id, workspace_id, name, description, photo_path, about_bio, created_at
    )
    select m.new_id, dest, e.name, e.description, null, e.about_bio, now()
    from public.employees e
    join _employee_map m on m.old_id = e.id;

    insert into public.employee_hours (employee_id, day, enabled, start_time, end_time)
    select m.new_id, h.day, h.enabled, h.start_time, h.end_time
    from public.employee_hours h
    join _employee_map m on m.old_id = h.employee_id;

    insert into public.employee_services (employee_id, service_id)
    select em.new_id, sm.new_id
    from public.employee_services es
    join _employee_map em on em.old_id = es.employee_id
    join _service_map sm on sm.old_id = es.service_id;
  end if;

  if p_catalog and p_demo_data then
    insert into public.promo_deals (workspace_id, service_id, price, weekdays)
    select dest, sm.new_id, pd.price, pd.weekdays
    from public.promo_deals pd
    join _service_map sm on sm.old_id = pd.service_id;
  end if;

  if p_demo_data then
    insert into public.site_about_images (id, workspace_id, path, sort_order, created_at)
    select
      gen_random_uuid(),
      dest,
      dest::text || '/' || regexp_replace(path, '^.*/', ''),
      sort_order,
      now()
    from public.site_about_images
    where workspace_id = src;
  end if;

  if p_catalog and p_demo_data then
    drop table if exists pg_temp._appointment_map;
    create temp table _appointment_map (
      old_id uuid primary key,
      new_id uuid not null
    ) on commit drop;

    insert into _appointment_map (old_id, new_id)
    select id, gen_random_uuid()
    from public.appointments
    where workspace_id = src;

    insert into public.appointments (
      id, workspace_id, client_name, phone, email, service_id, staff_id,
      start_time, end_time, note, status, created_at
    )
    select
      am.new_id,
      dest,
      a.client_name,
      a.phone,
      a.email,
      sm.new_id,
      em.new_id,
      a.start_time,
      a.end_time,
      a.note,
      a.status,
      a.created_at
    from public.appointments a
    join _appointment_map am on am.old_id = a.id
    join _service_map sm on sm.old_id = a.service_id
    left join _employee_map em on em.old_id = a.staff_id
    where a.workspace_id = src;

    insert into public.appointment_services (appointment_id, service_id, sort_order, price)
    select am.new_id, sm.new_id, aps.sort_order, aps.price
    from public.appointment_services aps
    join _appointment_map am on am.old_id = aps.appointment_id
    join _service_map sm on sm.old_id = aps.service_id;
  end if;

  update public.site_settings
  set
    hero_path = case
      when hero_path is null or btrim(hero_path) = '' then null
      else dest::text || '/' || regexp_replace(hero_path, '^.*/', '')
    end,
    promo_path = case
      when promo_path is null or btrim(promo_path) = '' then null
      else dest::text || '/' || regexp_replace(promo_path, '^.*/', '')
    end
  where workspace_id = dest;
end;
$$;

commit;
