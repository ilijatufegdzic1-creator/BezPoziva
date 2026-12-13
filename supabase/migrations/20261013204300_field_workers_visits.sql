create table public.field_workers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort_order int not null default 0
);

create table public.field_visits (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.field_workers (id) on delete restrict,
  salon_name text not null,
  location_label text not null default '',
  lat double precision,
  lng double precision,
  rating smallint not null check (rating between 1 and 5),
  purchased boolean not null default false,
  plan text check (plan in ('monthly', 'yearly')),
  created_at timestamptz not null default now()
);

create index field_visits_worker_id_idx on public.field_visits (worker_id);
create index field_visits_created_at_idx on public.field_visits (created_at desc);

alter table public.field_workers enable row level security;
alter table public.field_visits enable row level security;

revoke all on table public.field_workers from anon, authenticated, public;
revoke all on table public.field_visits from anon, authenticated, public;

insert into public.field_workers (id, name, sort_order) values
  ('00000000-0000-4000-8000-0000000000a1', 'Vuk', 1),
  ('00000000-0000-4000-8000-0000000000a2', 'Mata', 2);
