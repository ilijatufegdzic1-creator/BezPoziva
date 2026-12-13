create table public.site_visits (
  visitor_id uuid not null,
  visited_on date not null,
  created_at timestamptz not null default now(),
  primary key (visitor_id, visited_on)
);

alter table public.site_visits enable row level security;

revoke all on table public.site_visits from anon, authenticated, public;
