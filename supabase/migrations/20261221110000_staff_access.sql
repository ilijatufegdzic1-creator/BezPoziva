-- Employees get their own page, opened through a personal link the owner
-- hands out. Additive only: nothing that exists changes.

-- The link's token lives apart from `employees`, which the public site reads.
create table if not exists public.employee_access (
  employee_id uuid primary key references public.employees (id) on delete cascade,
  workspace_id uuid not null references public.demo_workspaces (id) on delete cascade,
  token text not null unique,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz
);

create index if not exists employee_access_workspace_idx
  on public.employee_access (workspace_id);

alter table public.employee_access enable row level security;
revoke all on table public.employee_access from anon, authenticated, public;

-- What employees may see and do on their page, the same for everyone in the
-- salon. Empty means the defaults in src/lib/staff-access.ts.
alter table public.site_settings
  add column if not exists staff_permissions jsonb not null default '{}'::jsonb;
