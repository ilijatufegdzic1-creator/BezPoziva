create table if not exists public.salon_closed_days (
  closed_date date primary key,
  created_at timestamptz not null default now()
);

alter table public.salon_closed_days enable row level security;

grant select on public.salon_closed_days to anon, authenticated;

drop policy if exists salon_closed_days_public_select on public.salon_closed_days;
create policy salon_closed_days_public_select
  on public.salon_closed_days
  for select
  to anon, authenticated
  using (true);
