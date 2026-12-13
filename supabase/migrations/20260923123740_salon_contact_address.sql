alter table public.site_settings
  add column if not exists contact_phone text not null default '',
  add column if not exists address text not null default '';
