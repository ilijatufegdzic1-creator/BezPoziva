alter table public.site_settings
  add column if not exists heading_font text not null default 'cinzel',
  add column if not exists body_font text not null default 'dm-sans',
  add column if not exists promo_path text,
  add column if not exists promo_text text not null default '';

create table if not exists public.salon_hours (
  day smallint primary key check (day >= 0 and day <= 6),
  enabled boolean not null default true,
  start_time time not null,
  end_time time not null
);

alter table public.salon_hours enable row level security;

grant select on public.salon_hours to anon, authenticated;

drop policy if exists salon_hours_public_select on public.salon_hours;
create policy salon_hours_public_select
  on public.salon_hours
  for select
  to anon, authenticated
  using (true);

insert into public.salon_hours (day, enabled, start_time, end_time)
values
  (1, true, '09:00', '18:00'),
  (2, true, '09:00', '18:00'),
  (3, true, '09:00', '18:00'),
  (4, true, '09:00', '18:00'),
  (5, true, '09:00', '19:00'),
  (6, true, '10:00', '16:00'),
  (0, false, '10:00', '16:00')
on conflict (day) do nothing;
