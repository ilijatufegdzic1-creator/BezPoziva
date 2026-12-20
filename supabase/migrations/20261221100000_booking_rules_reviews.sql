-- Rules against missed appointments, and ratings of employees.
--
-- Each salon can switch on: a deadline for cancelling, a monthly limit on
-- cancellations, a pause of online booking after several no-shows, and an
-- email after the appointment asking the client to rate the employee. It can
-- also switch off the client's own cancelling and moving through the link.
--
-- Everything here only adds, and every new rule is off by default (the link
-- stays on, as it has always been), so the code already deployed keeps
-- working and no salon sees a change until its owner turns something on.

begin;

alter table public.site_settings
  add column if not exists cancel_deadline_enabled boolean not null default false,
  add column if not exists cancel_deadline_hours integer not null default 12,
  add column if not exists cancel_limit_enabled boolean not null default false,
  add column if not exists cancel_limit_per_month integer not null default 3,
  add column if not exists no_show_pause_enabled boolean not null default false,
  add column if not exists no_show_pause_after integer not null default 3,
  add column if not exists client_manage_enabled boolean not null default true,
  add column if not exists reviews_enabled boolean not null default false,
  add column if not exists review_delay_hours integer not null default 1;

alter table public.site_settings
  drop constraint if exists site_settings_booking_rules_check;
alter table public.site_settings
  add constraint site_settings_booking_rules_check
  check (
    cancel_deadline_hours between 1 and 72
    and cancel_limit_per_month between 1 and 10
    and no_show_pause_after between 1 and 10
    and review_delay_hours in (1, 2, 24)
  );

-- client_cancelled_at: set when the client cancels through their link, so the
-- monthly limit counts only their own cancellations, not the salon's.
-- review_request_sent_at: when the "rate us" email went out.
alter table public.appointments
  add column if not exists client_cancelled_at timestamptz,
  add column if not exists review_request_sent_at timestamptz;

create index if not exists appointments_client_cancelled_idx
  on public.appointments (workspace_id, phone_key, client_cancelled_at)
  where client_cancelled_at is not null;

create index if not exists appointments_no_show_idx
  on public.appointments (workspace_id, phone_key, start_time)
  where status = 'no_show';

create index if not exists appointments_review_due_idx
  on public.appointments (end_time)
  where review_request_sent_at is null and staff_id is not null;

-- The owner can let a paused client book again: only no-shows after this
-- moment count toward the pause.
alter table public.client_notes
  add column if not exists no_show_reset_at timestamptz;

-- One rating per appointment, kept with the employee who did it.
create table if not exists public.appointment_reviews (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.demo_workspaces (id) on delete cascade,
  appointment_id uuid not null unique references public.appointments (id) on delete cascade,
  staff_id uuid not null references public.employees (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists appointment_reviews_staff_idx
  on public.appointment_reviews (workspace_id, staff_id, created_at desc);

alter table public.appointment_reviews enable row level security;
revoke all on table public.appointment_reviews from anon, authenticated, public;

commit;
