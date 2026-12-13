alter table public.site_settings
  add column if not exists promo_service_id uuid references public.services (id) on delete set null,
  add column if not exists promo_price text,
  add column if not exists promo_expires_on date;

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
  promo_service_id,
  promo_price,
  promo_expires_on,
  contact_phone,
  address,
  salon_name
) on public.site_settings to anon, authenticated;
