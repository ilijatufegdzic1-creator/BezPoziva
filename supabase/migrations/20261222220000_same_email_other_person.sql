-- One email may book the same time for two people: a parent for two children,
-- each with their own employee. The guard against a booking sent twice now
-- looks at the name too. It only relaxes the index, so the code already
-- deployed keeps working.

begin;

drop index if exists public.appointments_email_start_active_key;

create unique index appointments_email_start_active_key
  on public.appointments (
    workspace_id, lower(email), start_time, lower(btrim(client_name))
  )
  where status not in ('cancelled', 'no_show')
    and email <> '';

commit;
