alter table public.appointments
  drop constraint if exists appointments_status_check;

alter table public.appointments
  add constraint appointments_status_check
  check (status in ('pending', 'confirmed', 'cancelled', 'no_show'));

drop index if exists public.appointments_email_start_active_key;
drop index if exists public.appointments_staff_start_active_key;

create unique index appointments_email_start_active_key
  on public.appointments (workspace_id, lower(email), start_time)
  where status not in ('cancelled', 'no_show');

create unique index appointments_staff_start_active_key
  on public.appointments (workspace_id, staff_id, start_time)
  where status not in ('cancelled', 'no_show')
    and staff_id is not null;
