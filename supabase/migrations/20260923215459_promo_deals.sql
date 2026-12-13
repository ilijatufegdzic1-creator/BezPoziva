create table public.promo_deals (
  service_id uuid primary key references public.services (id) on delete cascade,
  price text not null
);

alter table public.promo_deals enable row level security;

grant select on public.promo_deals to anon, authenticated;

create policy promo_deals_public_select
  on public.promo_deals
  for select
  to anon, authenticated
  using (true);

insert into public.promo_deals (service_id, price)
select promo_service_id, promo_price
from public.site_settings
where id = 1
  and promo_service_id is not null
  and promo_price is not null
  and btrim(promo_price) <> ''
on conflict (service_id) do nothing;

alter table public.site_settings
  drop column if exists promo_service_id,
  drop column if exists promo_price;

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
  promo_expires_on,
  contact_phone,
  address,
  salon_name
) on public.site_settings to anon, authenticated;
