-- Appointments the salon writes in itself (walk-ins, phone calls) may have no
-- email. The guard against booking the same email twice at one time must not
-- treat every empty email as the same client, or two walk-ins with different
-- employees could not start at the same time. It only relaxes the index, so
-- the code already deployed keeps working.

begin;

drop index if exists public.appointments_email_start_active_key;

create unique index appointments_email_start_active_key
  on public.appointments (workspace_id, lower(email), start_time)
  where status not in ('cancelled', 'no_show')
    and email <> '';

commit;
