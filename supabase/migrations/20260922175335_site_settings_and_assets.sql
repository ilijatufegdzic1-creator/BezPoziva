create table public.site_settings (
  id integer primary key default 1 check (id = 1),
  background text not null default '#0f0f10',
  accent text not null default '#d7b867',
  hero_path text,
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;

grant select on public.site_settings to anon, authenticated;

create policy site_settings_public_select
  on public.site_settings
  for select
  to anon, authenticated
  using (true);

insert into public.site_settings (id, background, accent)
values (1, '#0f0f10', '#d7b867');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'site-assets',
  'site-assets',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
);

create policy site_assets_public_select
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'site-assets');
