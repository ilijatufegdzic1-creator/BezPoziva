-- Canonical demo workspace plus per-browser sandboxes.

create table public.demo_workspaces (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('canonical', 'sandbox')),
  created_at timestamptz not null default now()
);

create unique index demo_workspaces_one_canonical
  on public.demo_workspaces (kind)
  where kind = 'canonical';

alter table public.demo_workspaces enable row level security;

insert into public.demo_workspaces (id, kind)
values ('00000000-0000-4000-8000-000000000001', 'canonical');

-- site_settings: one row per workspace
alter table public.site_settings
  add column workspace_id uuid references public.demo_workspaces (id) on delete cascade;

update public.site_settings
set workspace_id = '00000000-0000-4000-8000-000000000001';

alter table public.site_settings
  alter column workspace_id set not null;

alter table public.site_settings
  drop constraint site_settings_id_check;

alter table public.site_settings
  drop constraint site_settings_pkey;

alter table public.site_settings
  drop column id;

alter table public.site_settings
  add primary key (workspace_id);

-- employees / services
alter table public.employees
  add column workspace_id uuid references public.demo_workspaces (id) on delete cascade;

update public.employees
set workspace_id = '00000000-0000-4000-8000-000000000001';

alter table public.employees
  alter column workspace_id set not null;

create index employees_workspace_id_idx on public.employees (workspace_id);

alter table public.services
  add column workspace_id uuid references public.demo_workspaces (id) on delete cascade;

update public.services
set workspace_id = '00000000-0000-4000-8000-000000000001';

alter table public.services
  alter column workspace_id set not null;

create index services_workspace_id_idx on public.services (workspace_id);

-- salon hours / closed days
alter table public.salon_hours
  add column workspace_id uuid references public.demo_workspaces (id) on delete cascade;

update public.salon_hours
set workspace_id = '00000000-0000-4000-8000-000000000001';

alter table public.salon_hours
  drop constraint salon_hours_pkey;

alter table public.salon_hours
  alter column workspace_id set not null;

alter table public.salon_hours
  add primary key (workspace_id, day);

alter table public.salon_closed_days
  add column workspace_id uuid references public.demo_workspaces (id) on delete cascade;

update public.salon_closed_days
set workspace_id = '00000000-0000-4000-8000-000000000001';

alter table public.salon_closed_days
  drop constraint salon_closed_days_pkey;

alter table public.salon_closed_days
  alter column workspace_id set not null;

alter table public.salon_closed_days
  add primary key (workspace_id, closed_date);

-- promo deals + appointments
alter table public.promo_deals
  add column workspace_id uuid references public.demo_workspaces (id) on delete cascade;

update public.promo_deals
set workspace_id = '00000000-0000-4000-8000-000000000001';

alter table public.promo_deals
  alter column workspace_id set not null;

create index promo_deals_workspace_id_idx on public.promo_deals (workspace_id);

alter table public.appointments
  add column workspace_id uuid references public.demo_workspaces (id) on delete cascade;

update public.appointments
set workspace_id = '00000000-0000-4000-8000-000000000001';

alter table public.appointments
  alter column workspace_id set not null;

create index appointments_workspace_id_idx on public.appointments (workspace_id);

drop index if exists public.appointments_email_start_active_key;
drop index if exists public.appointments_staff_start_active_key;

create unique index appointments_email_start_active_key
  on public.appointments (workspace_id, lower(email), start_time)
  where status is distinct from 'cancelled';

create unique index appointments_staff_start_active_key
  on public.appointments (workspace_id, staff_id, start_time)
  where status is distinct from 'cancelled'
    and staff_id is not null;

-- Public Data API must not list every sandbox.
drop policy if exists employees_public_select on public.employees;
drop policy if exists employee_hours_public_select on public.employee_hours;
drop policy if exists employee_services_public_select on public.employee_services;
drop policy if exists services_public_select on public.services;
drop policy if exists salon_hours_public_select on public.salon_hours;
drop policy if exists salon_closed_days_public_select on public.salon_closed_days;
drop policy if exists site_settings_public_select on public.site_settings;
drop policy if exists promo_deals_public_select on public.promo_deals;
drop policy if exists appointments_public_insert on public.appointments;

revoke select on public.employees from anon, authenticated;
revoke select on public.employee_hours from anon, authenticated;
revoke select on public.employee_services from anon, authenticated;
revoke select on public.services from anon, authenticated;
revoke select on public.salon_hours from anon, authenticated;
revoke select on public.salon_closed_days from anon, authenticated;
revoke select on public.site_settings from anon, authenticated;
revoke select on public.promo_deals from anon, authenticated;
revoke insert on public.appointments from anon, authenticated;

create or replace function public.clone_canonical_workspace()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  src constant uuid := '00000000-0000-4000-8000-000000000001';
  dest uuid;
begin
  insert into public.demo_workspaces (kind)
  values ('sandbox')
  returning id into dest;

  insert into public.site_settings (
    workspace_id, background, accent, hero_path, heading_font, body_font,
    promo_path, promo_text, promo_expires_on, contact_phone, address,
    salon_name, contact_email, updated_at
  )
  select
    dest, background, accent, hero_path, heading_font, body_font,
    promo_path, promo_text, promo_expires_on, contact_phone, address,
    salon_name, contact_email, now()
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

  drop table if exists pg_temp._service_map;
  create temp table _service_map (
    old_id uuid primary key,
    new_id uuid not null
  ) on commit drop;

  insert into _service_map (old_id, new_id)
  select id, gen_random_uuid()
  from public.services
  where workspace_id = src;

  insert into public.services (id, workspace_id, name, duration, price, sort_order, created_at)
  select m.new_id, dest, s.name, s.duration, s.price, s.sort_order, now()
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

  insert into public.employees (id, workspace_id, name, created_at)
  select m.new_id, dest, e.name, now()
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

  insert into public.promo_deals (workspace_id, service_id, price)
  select dest, sm.new_id, pd.price
  from public.promo_deals pd
  join _service_map sm on sm.old_id = pd.service_id;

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
$$;

revoke all on function public.clone_canonical_workspace() from public;
revoke all on function public.clone_canonical_workspace() from anon, authenticated;
grant execute on function public.clone_canonical_workspace() to postgres, service_role;
