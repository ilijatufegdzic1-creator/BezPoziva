-- Real client salons next to the demo workspaces: one deployment serves every
-- salon and picks the workspace from the request host.
--
-- Everything here only adds (tables, columns, functions), so the code that is
-- already deployed keeps working against the same database.

-- 1. A third kind of workspace -------------------------------------------------

do $$
declare
  existing record;
begin
  for existing in
    select conname
    from pg_constraint
    where conrelid = 'public.demo_workspaces'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%kind%'
  loop
    execute format(
      'alter table public.demo_workspaces drop constraint %I',
      existing.conname
    );
  end loop;
end;
$$;

alter table public.demo_workspaces
  add constraint demo_workspaces_kind_check
  check (kind in ('canonical', 'sandbox', 'client'));

-- 2. Hosts -> workspace ----------------------------------------------------------

create table public.workspace_hosts (
  host text primary key
    check (host = lower(host) and host !~ '\s' and host <> ''),
  workspace_id uuid not null
    references public.demo_workspaces (id) on delete cascade,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);

create index workspace_hosts_workspace_id_idx
  on public.workspace_hosts (workspace_id);

create unique index workspace_hosts_one_primary
  on public.workspace_hosts (workspace_id)
  where is_primary;

insert into public.workspace_hosts (host, workspace_id, is_primary)
select v.host, v.workspace_id, true
from (
  values
    ('frizer-demo.bezpoziva.rs', '00000000-0000-4000-8000-000000000001'::uuid),
    ('kozmeticki-demo.bezpoziva.rs', '00000000-0000-4000-8000-000000000002'::uuid)
) as v (host, workspace_id)
where exists (
  select 1 from public.demo_workspaces w where w.id = v.workspace_id
);

-- 3. Leads from the marketing contact form ---------------------------------------

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  salon text not null,
  address text not null default '',
  phone text not null,
  message text not null default '',
  status text not null default 'new'
    check (status in ('new', 'contacted', 'won', 'lost')),
  workspace_id uuid references public.demo_workspaces (id) on delete set null,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index leads_created_at_idx on public.leads (created_at desc);

-- 4. Agents can be retired without losing their history --------------------------

alter table public.field_workers
  add column if not exists active boolean not null default true;

-- 5. Per-salon account: login, Telegram, subscription, who brought it ------------

create table public.salon_accounts (
  workspace_id uuid primary key
    references public.demo_workspaces (id) on delete cascade,
  slug text not null unique
    check (slug ~ '^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$'),
  status text not null default 'active'
    check (status in ('active', 'paused', 'ended')),
  password_hash text,
  telegram_chat_ids text[] not null default '{}',
  telegram_link_code text not null unique,
  plan text check (plan in ('monthly', 'yearly')),
  -- Price of one plan period: a month for monthly, a year for yearly.
  price_eur numeric(10, 2) not null default 0 check (price_eur >= 0),
  paid_until date,
  agent_id uuid references public.field_workers (id) on delete set null,
  source_visit_id uuid references public.field_visits (id) on delete set null,
  source_lead_id uuid references public.leads (id) on delete set null,
  domain_kind text not null default 'ours'
    check (domain_kind in ('ours', 'own', 'via_us')),
  domain_renews_on date,
  contact_name text not null default '',
  contact_phone text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index salon_accounts_agent_id_idx on public.salon_accounts (agent_id);

create table public.salon_payments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null
    references public.demo_workspaces (id) on delete cascade,
  kind text not null default 'subscription'
    check (kind in ('subscription', 'setup', 'domain', 'other')),
  amount_eur numeric(10, 2) not null check (amount_eur >= 0),
  paid_on date not null default current_date,
  covers_until date,
  note text not null default '',
  created_at timestamptz not null default now()
);

create index salon_payments_workspace_id_idx
  on public.salon_payments (workspace_id, paid_on desc);

create table public.agent_commissions (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null
    references public.field_workers (id) on delete restrict,
  workspace_id uuid references public.demo_workspaces (id) on delete set null,
  amount_eur numeric(10, 2) not null check (amount_eur > 0),
  earned_on date not null default current_date,
  paid_on date,
  note text not null default '',
  created_at timestamptz not null default now()
);

create index agent_commissions_agent_id_idx
  on public.agent_commissions (agent_id);

-- 6. Visits know their salon ------------------------------------------------------
-- The visitor cookie is per host, so (visitor_id, visited_on) stays unique.

alter table public.site_visits
  add column if not exists workspace_id uuid
    references public.demo_workspaces (id) on delete cascade;

create index if not exists site_visits_workspace_day_idx
  on public.site_visits (workspace_id, visited_on);

-- 7. Server-only tables -----------------------------------------------------------

alter table public.workspace_hosts enable row level security;
alter table public.leads enable row level security;
alter table public.salon_accounts enable row level security;
alter table public.salon_payments enable row level security;
alter table public.agent_commissions enable row level security;

revoke all on table public.workspace_hosts from anon, authenticated, public;
revoke all on table public.leads from anon, authenticated, public;
revoke all on table public.salon_accounts from anon, authenticated, public;
revoke all on table public.salon_payments from anon, authenticated, public;
revoke all on table public.agent_commissions from anon, authenticated, public;

-- 8. One place that copies a workspace --------------------------------------------
-- p_catalog: categories, services, employees and what hangs off them.
-- p_demo_data: closed days, promo deals, gallery rows and appointments; only a
-- demo sandbox wants those.

create function public.copy_workspace_content(
  p_src uuid,
  p_dest uuid,
  p_catalog boolean,
  p_demo_data boolean
)
returns void
language plpgsql
security definer
set search_path = public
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

    insert into public.appointment_services (appointment_id, service_id, sort_order)
    select am.new_id, sm.new_id, aps.sort_order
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

revoke all on function public.copy_workspace_content(uuid, uuid, boolean, boolean) from public;
revoke all on function public.copy_workspace_content(uuid, uuid, boolean, boolean) from anon, authenticated;
grant execute on function public.copy_workspace_content(uuid, uuid, boolean, boolean) to postgres, service_role;

-- Same signature and result as before; the body now lives in the shared copy.
create or replace function public.clone_canonical_workspace(
  p_src uuid default '00000000-0000-4000-8000-000000000001'::uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  dest uuid;
begin
  if not exists (
    select 1
    from public.demo_workspaces
    where id = p_src
      and kind = 'canonical'
  ) then
    raise exception 'Canonical workspace not found: %', p_src;
  end if;

  insert into public.demo_workspaces (kind)
  values ('sandbox')
  returning id into dest;

  perform public.copy_workspace_content(p_src, dest, true, true);

  return dest;
end;
$$;

-- 9. A client salon made from a demo template --------------------------------------

create function public.create_client_workspace(
  p_src uuid,
  p_name text,
  p_slug text,
  p_host text,
  p_with_catalog boolean,
  p_password_hash text,
  p_link_code text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  dest uuid;
  v_name text := btrim(coalesce(p_name, ''));
  host_name text := lower(btrim(coalesce(p_host, '')));
begin
  if v_name = '' then
    raise exception 'Salon name is required';
  end if;
  if host_name = '' then
    raise exception 'Host is required';
  end if;
  if not exists (
    select 1
    from public.demo_workspaces
    where id = p_src
      and kind = 'canonical'
  ) then
    raise exception 'Template workspace not found: %', p_src;
  end if;

  insert into public.demo_workspaces (kind)
  values ('client')
  returning id into dest;

  perform public.copy_workspace_content(p_src, dest, p_with_catalog, false);

  -- The look comes from the template; everything that describes the demo
  -- salon itself starts empty.
  update public.site_settings
  set
    salon_name = v_name,
    promo_path = null,
    promo_text = '',
    promo_expires_on = null,
    contact_phone = '',
    address = '',
    contact_email = '',
    about_text = '',
    about_visible = false,
    loyalty_enabled = false,
    updated_at = now()
  where workspace_id = dest;

  insert into public.salon_accounts (
    workspace_id, slug, password_hash, telegram_link_code
  )
  values (dest, p_slug, p_password_hash, p_link_code);

  insert into public.workspace_hosts (host, workspace_id, is_primary)
  values (host_name, dest, true);

  return dest;
end;
$$;

revoke all on function public.create_client_workspace(uuid, text, text, text, boolean, text, text) from public;
revoke all on function public.create_client_workspace(uuid, text, text, text, boolean, text, text) from anon, authenticated;
grant execute on function public.create_client_workspace(uuid, text, text, text, boolean, text, text) to postgres, service_role;

-- 10. Activity per client salon, for the owner panel -------------------------------

create function public.client_salon_activity()
returns table (
  workspace_id uuid,
  bookings_7d bigint,
  bookings_30d bigint,
  last_booking_at timestamptz,
  visits_30d bigint
)
language sql
stable
security definer
set search_path = public
as $$
  select
    w.id,
    (
      select count(*)
      from public.appointments a
      where a.workspace_id = w.id
        and a.created_at >= now() - interval '7 days'
    ),
    (
      select count(*)
      from public.appointments a
      where a.workspace_id = w.id
        and a.created_at >= now() - interval '30 days'
    ),
    (
      select max(a.created_at)
      from public.appointments a
      where a.workspace_id = w.id
    ),
    (
      select count(*)
      from public.site_visits v
      where v.workspace_id = w.id
        and v.visited_on >= current_date - 30
    )
  from public.demo_workspaces w
  where w.kind = 'client';
$$;

revoke all on function public.client_salon_activity() from public;
revoke all on function public.client_salon_activity() from anon, authenticated;
grant execute on function public.client_salon_activity() to postgres, service_role;
