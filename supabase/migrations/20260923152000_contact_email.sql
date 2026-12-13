alter table public.site_settings
  add column if not exists contact_email text not null default '';

revoke select on public.site_settings from anon, authenticated;

grant select (
  id,
  background,
  accent,
  hero_path,
  updated_at,
  heading_font,
  body_font,
  promo_path,
  promo_text,
  contact_phone,
  address,
  salon_name
) on public.site_settings to anon, authenticated;
