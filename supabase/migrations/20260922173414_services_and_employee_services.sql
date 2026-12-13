create table public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  duration integer not null check (duration > 0),
  price text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.employee_services (
  employee_id uuid not null references public.employees (id) on delete cascade,
  service_id uuid not null references public.services (id) on delete cascade,
  primary key (employee_id, service_id)
);

alter table public.services enable row level security;
alter table public.employee_services enable row level security;

grant select on public.services to anon, authenticated;
grant select on public.employee_services to anon, authenticated;

create policy services_public_select
  on public.services
  for select
  to anon, authenticated
  using (true);

create policy employee_services_public_select
  on public.employee_services
  for select
  to anon, authenticated
  using (true);

with seeded as (
  insert into public.services (name, duration, price, sort_order)
  values
    ('Fade sisanje', 45, '1.200 RSD', 1),
    ('Klasicno sisanje', 30, '900 RSD', 2),
    ('Sredjivanje brade', 20, '700 RSD', 3)
  returning id, name
)
insert into public.employee_services (employee_id, service_id)
select e.id, s.id
from public.employees e
cross join seeded s;

update public.appointments as a
set service_id = s.id::text
from public.services as s
where (a.service_id = 'fade' and s.name = 'Fade sisanje')
   or (a.service_id = 'classic' and s.name = 'Klasicno sisanje')
   or (a.service_id = 'beard' and s.name = 'Sredjivanje brade');
