-- When each scheduled job last finished without a failure. /api/health reads
-- it, so whoever watches that address from outside also learns that a job has
-- stopped. The rows start as if every job has just run.

begin;

create table if not exists public.job_runs (
  name text primary key,
  last_ok_at timestamptz not null default now()
);

alter table public.job_runs enable row level security;
revoke all on table public.job_runs from anon, authenticated;
grant select, insert, update, delete on table public.job_runs to service_role;

insert into public.job_runs (name)
values
  ('reminders'),
  ('daily-review'),
  ('telegram-webhook'),
  ('daily-maintenance'),
  ('demo-fill'),
  ('demo-visits')
on conflict (name) do nothing;

commit;
