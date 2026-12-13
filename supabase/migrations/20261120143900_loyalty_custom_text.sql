alter table public.site_settings
  add column if not exists loyalty_title text,
  add column if not exists loyalty_text text;

create or replace function public.clone_canonical_workspace(p_src uuid default '00000000-0000-4000-8000-000000000001'::uuid)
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
