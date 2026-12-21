-- Odmor: whole days on which one employee takes no appointments (a holiday,
-- sick leave, a day off) while the salon itself stays open. Both ends of the
-- period are included. Nothing can be booked with that person on those days;
-- appointments that already sit there stay.

begin;

create table if not exists public.employee_time_off (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.demo_workspaces (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  start_date date not null,
  end_date date not null,
  created_at timestamptz not null default now(),
  constraint employee_time_off_range_check check (start_date <= end_date)
);

create index if not exists employee_time_off_employee_idx
  on public.employee_time_off (employee_id, end_date);

create index if not exists employee_time_off_workspace_idx
  on public.employee_time_off (workspace_id, end_date);

alter table public.employee_time_off enable row level security;
revoke all on table public.employee_time_off from anon, authenticated, public;

commit;
