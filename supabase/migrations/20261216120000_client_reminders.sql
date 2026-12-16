-- Email reminder to the client before a confirmed appointment.
--
-- Each salon picks 24h, 2h or no reminder. Only client salons send them; our
-- demos and the visitors' sandboxes never do, whatever their setting says.
-- Everything here only adds, so the code already deployed keeps working.

alter table public.site_settings
  add column if not exists client_reminder text not null default '24h';

alter table public.site_settings
  drop constraint if exists site_settings_client_reminder_check;
alter table public.site_settings
  add constraint site_settings_client_reminder_check
  check (client_reminder in ('off', '2h', '24h'));

alter table public.appointments
  add column if not exists confirmed_at timestamptz,
  add column if not exists reminder_sent_at timestamptz;

-- confirmed_at: when the salon last confirmed, so a reservation confirmed
-- after its reminder time does not get a reminder right behind the
-- confirmation email.
-- reminder_sent_at: cleared whenever the time changes, so a moved
-- appointment is reminded of its new time.
create or replace function public.set_appointment_reminder_state()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status = 'confirmed'
    and (tg_op = 'INSERT' or old.status is distinct from 'confirmed') then
    new.confirmed_at := now();
  end if;
  if tg_op = 'UPDATE' and new.start_time is distinct from old.start_time then
    new.reminder_sent_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists appointments_reminder_state on public.appointments;
create trigger appointments_reminder_state
before insert or update of status, start_time on public.appointments
for each row execute function public.set_appointment_reminder_state();

create index if not exists appointments_reminder_due_idx
  on public.appointments (start_time)
  where status = 'confirmed' and reminder_sent_at is null;
