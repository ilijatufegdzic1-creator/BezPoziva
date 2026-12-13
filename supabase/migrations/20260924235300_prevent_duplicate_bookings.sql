with ranked as (
  select
    id,
    row_number() over (
      partition by lower(email), start_time
      order by created_at
    ) as rn
  from public.appointments
  where status is distinct from 'cancelled'
)
update public.appointments as appointment
set status = 'cancelled'
from ranked
where appointment.id = ranked.id
  and ranked.rn > 1;

create unique index if not exists appointments_email_start_active_key
  on public.appointments (lower(email), start_time)
  where status is distinct from 'cancelled';

create unique index if not exists appointments_staff_start_active_key
  on public.appointments (staff_id, start_time)
  where status is distinct from 'cancelled'
    and staff_id is not null;
