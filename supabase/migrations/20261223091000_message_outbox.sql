-- Messages about appointments that still have to go out: emails to clients
-- and Telegram messages to salons. A row is written before the message is
-- sent and deleted once it has gone, so what stays behind is what failed, or
-- was cut off, and the reminders job sends it again.
--
-- A row says which message about which appointment, never its text: the text
-- is made from the appointment as it then stands. Nobody's name or contact
-- is in here.

begin;

create table if not exists public.message_outbox (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.demo_workspaces (id) on delete cascade,
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  kind text not null,
  -- What the appointment itself does not say, such as its earlier time.
  data jsonb not null default '{}'::jsonb,
  attempts integer not null default 0,
  next_try_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists message_outbox_next_try_idx
  on public.message_outbox (next_try_at);
create index if not exists message_outbox_appointment_idx
  on public.message_outbox (appointment_id);
create index if not exists message_outbox_workspace_idx
  on public.message_outbox (workspace_id);

alter table public.message_outbox enable row level security;
revoke all on table public.message_outbox from anon, authenticated;
grant select, insert, update, delete on table public.message_outbox to service_role;

commit;
