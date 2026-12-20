-- What happened in a salon, shown newest first on the admin's "Obaveštenja"
-- page: a new reservation, a cancellation, a move, a rating, the day's review.
--
-- The app writes a row at the moment something happens. Each row keeps its
-- own copy of the names and of the appointment's time, so it still reads
-- right after the appointment is moved or deleted. `meta` holds what only
-- some kinds have (the time before a move, a rating, the day's numbers).

begin;

create table if not exists public.salon_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.demo_workspaces (id) on delete cascade,
  type text not null,
  appointment_id uuid references public.appointments (id) on delete set null,
  client_name text not null default '',
  service_name text not null default '',
  staff_name text not null default '',
  start_time timestamptz,
  -- The employee who did it from their own page; empty for the owner, the
  -- client and the app itself.
  actor_name text not null default '',
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists salon_events_workspace_idx
  on public.salon_events (workspace_id, created_at desc);

alter table public.salon_events enable row level security;
revoke all on table public.salon_events from anon, authenticated, public;

commit;
