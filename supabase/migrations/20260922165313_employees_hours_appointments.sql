create table public.employees (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table public.employee_hours (
  employee_id uuid not null references public.employees (id) on delete cascade,
  day smallint not null check (day >= 0 and day <= 6),
  enabled boolean not null default true,
  start_time time not null,
  end_time time not null,
  primary key (employee_id, day)
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  client_name text not null,
  phone text not null,
  email text not null,
  service_id text not null,
  staff_id uuid references public.employees (id) on delete set null,
  start_time timestamptz not null,
  end_time timestamptz not null,
  note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled')),
  created_at timestamptz not null default now()
);

create index appointments_start_time_idx on public.appointments (start_time);
create index appointments_staff_start_idx on public.appointments (staff_id, start_time);

alter table public.employees enable row level security;
alter table public.employee_hours enable row level security;
alter table public.appointments enable row level security;

grant select on public.employees to anon, authenticated;
grant select on public.employee_hours to anon, authenticated;
grant insert on public.appointments to anon, authenticated;

create policy employees_public_select
  on public.employees
  for select
  to anon, authenticated
  using (true);

create policy employee_hours_public_select
  on public.employee_hours
  for select
  to anon, authenticated
  using (true);

create policy appointments_public_insert
  on public.appointments
  for insert
  to anon, authenticated
  with check (status = 'pending');

with emp as (
  insert into public.employees (name)
  values ('Zaposleni 1')
  returning id
)
insert into public.employee_hours (employee_id, day, enabled, start_time, end_time)
select
  emp.id,
  v.day,
  v.enabled,
  v.start_time::time,
  v.end_time::time
from emp
cross join (
  values
    (1, true, '09:00', '18:00'),
    (2, true, '09:00', '18:00'),
    (3, true, '09:00', '18:00'),
    (4, true, '09:00', '18:00'),
    (5, true, '09:00', '19:00'),
    (6, true, '10:00', '16:00'),
    (0, false, '10:00', '16:00')
) as v(day, enabled, start_time, end_time);
