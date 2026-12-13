alter table public.site_settings
  add column if not exists salon_name text not null default '';
