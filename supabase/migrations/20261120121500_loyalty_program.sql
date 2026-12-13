-- Per-workspace loyalty program: settings on site_settings, manual reward
-- redemptions, and RPCs that derive points from showed-up visits.

alter table public.site_settings
  add column if not exists loyalty_enabled boolean not null default false,
  add column if not exists loyalty_starts_on date,
  add column if not exists loyalty_ends_on date,
  add column if not exists loyalty_money_per_point numeric
    check (loyalty_money_per_point is null or loyalty_money_per_point > 0),
  add column if not exists loyalty_currency text not null default 'RSD'
    check (loyalty_currency in ('RSD', 'EUR')),
  add column if not exists loyalty_points_goal integer
    check (loyalty_points_goal is null or loyalty_points_goal between 1 and 20),
  add column if not exists loyalty_reward text;

create table if not exists public.loyalty_redemptions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.demo_workspaces (id) on delete cascade,
  phone_key text not null,
  reward_text text not null,
  points_used integer not null check (points_used > 0),
  redeemed_at timestamptz not null default now()
);

create index if not exists loyalty_redemptions_workspace_phone_idx
  on public.loyalty_redemptions (workspace_id, phone_key, redeemed_at desc);

alter table public.loyalty_redemptions enable row level security;
revoke all on table public.loyalty_redemptions from anon, authenticated;

-- Empty result when the program is off or not fully configured.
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
set search_path = public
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
        sum(public.price_amount(s.price))
          filter (where public.price_currency(s.price) = c.currency),
        0
      ) as total
    from visits v
    cross join cfg c
    left join lateral (
      select aps.service_id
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

create or replace function public.redeem_loyalty_reward(
  p_workspace_id uuid,
  p_phone_key text
)
returns boolean
language plpgsql
set search_path = public
as $$
declare
  v_points integer;
  v_goal integer;
  v_reward text;
begin
  if coalesce(btrim(p_phone_key), '') = '' then
    return false;
  end if;

  perform pg_advisory_xact_lock(
    hashtext('loyalty:' || p_workspace_id::text || ':' || p_phone_key)
  );

  select l.points, l.goal
  into v_points, v_goal
  from public.client_loyalty(p_workspace_id, array[p_phone_key]) l;

  if v_goal is null or coalesce(v_points, 0) < v_goal then
    return false;
  end if;

  select coalesce(nullif(btrim(ss.loyalty_reward), ''), 'Nagrada')
  into v_reward
  from public.site_settings ss
  where ss.workspace_id = p_workspace_id;

  insert into public.loyalty_redemptions (workspace_id, phone_key, reward_text, points_used)
  values (p_workspace_id, p_phone_key, v_reward, v_goal);

  return true;
end;
$$;

revoke all on function public.client_loyalty(uuid, text[]) from public, anon, authenticated;
revoke all on function public.redeem_loyalty_reward(uuid, text) from public, anon, authenticated;
grant execute on function public.client_loyalty(uuid, text[]) to postgres, service_role;
grant execute on function public.redeem_loyalty_reward(uuid, text) to postgres, service_role;

create or replace function public.clone_canonical_workspace(
  p_src uuid default '00000000-0000-4000-8000-000000000001'::uuid
)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  src uuid := p_src;
  dest uuid;
begin
  if not exists (
    select 1
    from public.demo_workspaces
    where id = src
      and kind = 'canonical'
  ) then
    raise exception 'Canonical workspace not found: %', src;
  end if;

  insert into public.demo_workspaces (kind)
  values ('sandbox')
  returning id into dest;

  insert into public.site_settings (
    workspace_id, background, accent, hero_path, heading_font, body_font,
    promo_path, promo_text, promo_expires_on, contact_phone, address,
    salon_name, contact_email, allow_multi_service, daily_review_on,
    about_text, about_visible, about_team_visible,
    loyalty_enabled, loyalty_starts_on, loyalty_ends_on,
    loyalty_money_per_point, loyalty_currency, loyalty_points_goal, loyalty_reward,
    updated_at
  )
  select
    dest, background, accent, hero_path, heading_font, body_font,
    promo_path, promo_text, promo_expires_on, contact_phone, address,
    salon_name, contact_email, allow_multi_service, null,
    about_text, about_visible, about_team_visible,
    loyalty_enabled, loyalty_starts_on, loyalty_ends_on,
    loyalty_money_per_point, loyalty_currency, loyalty_points_goal, loyalty_reward,
    now()
  from public.site_settings
  where workspace_id = src;

  insert into public.salon_hours (workspace_id, day, enabled, start_time, end_time)
  select dest, day, enabled, start_time, end_time
  from public.salon_hours
  where workspace_id = src;

  insert into public.salon_closed_days (workspace_id, closed_date, created_at)
  select dest, closed_date, created_at
  from public.salon_closed_days
  where workspace_id = src;

  insert into public.service_categories (workspace_id, name, sort_order)
  select dest, name, sort_order
  from public.service_categories
  where workspace_id = src;

  drop table if exists pg_temp._service_map;
  create temp table _service_map (
    old_id uuid primary key,
    new_id uuid not null
  ) on commit drop;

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

  drop table if exists pg_temp._employee_map;
  create temp table _employee_map (
    old_id uuid primary key,
    new_id uuid not null
  ) on commit drop;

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

  insert into public.promo_deals (workspace_id, service_id, price, weekdays)
  select dest, sm.new_id, pd.price, pd.weekdays
  from public.promo_deals pd
  join _service_map sm on sm.old_id = pd.service_id;

  insert into public.site_about_images (id, workspace_id, path, sort_order, created_at)
  select
    gen_random_uuid(),
    dest,
    dest::text || '/' || regexp_replace(path, '^.*/', ''),
    sort_order,
    now()
  from public.site_about_images
  where workspace_id = src;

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

  insert into public.appointment_services (appointment_id, service_id, sort_order)
  select am.new_id, sm.new_id, aps.sort_order
  from public.appointment_services aps
  join _appointment_map am on am.old_id = aps.appointment_id
  join _service_map sm on sm.old_id = aps.service_id;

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

  return dest;
end;
$function$;
