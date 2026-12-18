-- Pause inside the working day: one per day, for the salon (it holds for
-- everyone) and for each employee. Nothing can be booked into it; appointments
-- that already sit there stay.
alter table public.salon_hours
  add column if not exists break_start time,
  add column if not exists break_end time;

alter table public.employee_hours
  add column if not exists break_start time,
  add column if not exists break_end time;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'salon_hours_break_check'
  ) then
    alter table public.salon_hours
      add constraint salon_hours_break_check check (
        (break_start is null and break_end is null)
        or (break_start is not null and break_end is not null and break_start < break_end)
      );
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'employee_hours_break_check'
  ) then
    alter table public.employee_hours
      add constraint employee_hours_break_check check (
        (break_start is null and break_end is null)
        or (break_start is not null and break_end is not null and break_start < break_end)
      );
  end if;
end $$;

-- The owner can hide a promotion from clients without deleting it.
alter table public.site_settings
  add column if not exists promo_paused boolean not null default false;

-- A note the salon keeps on a client. Clients are grouped by phone number, the
-- same key list_clients uses.
create table if not exists public.client_notes (
  workspace_id uuid not null references public.demo_workspaces (id) on delete cascade,
  phone_key text not null,
  note text not null default '',
  updated_at timestamptz not null default now(),
  primary key (workspace_id, phone_key)
);

alter table public.client_notes enable row level security;
revoke all on table public.client_notes from anon, authenticated, public;
