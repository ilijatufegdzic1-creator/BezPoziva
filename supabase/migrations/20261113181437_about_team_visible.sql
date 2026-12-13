alter table public.site_settings
  add column if not exists about_team_visible boolean not null default true;

grant select (
  workspace_id,
  background,
  accent,
  hero_path,
  updated_at,
  heading_font,
  body_font,
  promo_path,
  promo_text,
  promo_expires_on,
  contact_phone,
  address,
  salon_name,
  allow_multi_service,
  about_text,
  about_visible,
  about_team_visible
) on public.site_settings to anon, authenticated;
