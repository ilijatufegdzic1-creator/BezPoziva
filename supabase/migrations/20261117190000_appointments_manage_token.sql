-- Client self-service manage link (cancel / request reschedule via email).

alter table public.appointments
  add column if not exists manage_token text,
  add column if not exists client_reschedule_requested boolean not null default false;

create unique index if not exists appointments_manage_token_key
  on public.appointments (manage_token)
  where manage_token is not null;
