insert into public.demo_workspaces (id, kind)
values ('00000000-0000-4000-8000-000000000002', 'canonical')
on conflict (id) do nothing;

insert into public.site_settings (
  workspace_id, background, accent, hero_path, heading_font, body_font,
  promo_path, promo_text, promo_expires_on, contact_phone, address,
  salon_name, contact_email, updated_at
)
values (
  '00000000-0000-4000-8000-000000000002',
  '#0f0a0d',
  '#f499a1',
  '00000000-0000-4000-8000-000000000002/hero.jpg',
  'playfair',
  'nunito-sans',
  null,
  '',
  null,
  '+381 6123456789',
  'Kralja Petra 12',
  'Studio LUNA',
  'luna@example.com',
  now()
)
on conflict (workspace_id) do update
set
  background = excluded.background,
  accent = excluded.accent,
  hero_path = excluded.hero_path,
  heading_font = excluded.heading_font,
  body_font = excluded.body_font,
  salon_name = excluded.salon_name,
  contact_phone = excluded.contact_phone,
  address = excluded.address,
  contact_email = excluded.contact_email,
  updated_at = now();

insert into public.salon_hours (workspace_id, day, enabled, start_time, end_time)
values
  ('00000000-0000-4000-8000-000000000002', 0, false, '10:00', '16:00'),
  ('00000000-0000-4000-8000-000000000002', 1, true, '09:00', '18:00'),
  ('00000000-0000-4000-8000-000000000002', 2, true, '09:00', '18:00'),
  ('00000000-0000-4000-8000-000000000002', 3, true, '09:00', '18:00'),
  ('00000000-0000-4000-8000-000000000002', 4, true, '09:00', '18:00'),
  ('00000000-0000-4000-8000-000000000002', 5, true, '09:00', '20:00'),
  ('00000000-0000-4000-8000-000000000002', 6, true, '10:00', '16:00')
on conflict (workspace_id, day) do update
set
  enabled = excluded.enabled,
  start_time = excluded.start_time,
  end_time = excluded.end_time;

insert into public.service_categories (workspace_id, name, sort_order)
values
  ('00000000-0000-4000-8000-000000000002', 'Nokti', 1),
  ('00000000-0000-4000-8000-000000000002', 'Tretmani', 2),
  ('00000000-0000-4000-8000-000000000002', 'Trepavice', 3),
  ('00000000-0000-4000-8000-000000000002', 'Depilacija', 4)
on conflict (workspace_id, name) do update
set sort_order = excluded.sort_order;

insert into public.employees (id, workspace_id, name)
values
  ('00000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000002', 'Mila'),
  ('00000000-0000-4000-8000-000000000022', '00000000-0000-4000-8000-000000000002', 'Sara')
on conflict (id) do update
set name = excluded.name;

insert into public.employee_hours (employee_id, day, enabled, start_time, end_time)
select e.id, h.day, h.enabled, h.start_time, h.end_time
from (values
  ('00000000-0000-4000-8000-000000000021'::uuid),
  ('00000000-0000-4000-8000-000000000022'::uuid)
) as e(id)
cross join (values
  (0::smallint, false, '10:00'::time, '16:00'::time),
  (1, true, '09:00', '18:00'),
  (2, true, '09:00', '18:00'),
  (3, true, '09:00', '18:00'),
  (4, true, '09:00', '18:00'),
  (5, true, '09:00', '19:00'),
  (6, true, '10:00', '16:00')
) as h(day, enabled, start_time, end_time)
on conflict (employee_id, day) do update
set
  enabled = excluded.enabled,
  start_time = excluded.start_time,
  end_time = excluded.end_time;

insert into public.services (
  id, workspace_id, name, duration, price, sort_order, category, details
)
values
  (
    '00000000-0000-4000-8000-000000000031',
    '00000000-0000-4000-8000-000000000002',
    'Manikir',
    45,
    '1800 RSD',
    1,
    'Nokti',
    ''
  ),
  (
    '00000000-0000-4000-8000-000000000032',
    '00000000-0000-4000-8000-000000000002',
    'Manikir gel lak',
    60,
    '2500 RSD',
    2,
    'Nokti',
    'Manikir sa trajnim gel lakom, traje oko sat vremena.'
  ),
  (
    '00000000-0000-4000-8000-000000000033',
    '00000000-0000-4000-8000-000000000002',
    'Pedikir',
    60,
    '2800 RSD',
    3,
    'Nokti',
    ''
  ),
  (
    '00000000-0000-4000-8000-000000000034',
    '00000000-0000-4000-8000-000000000002',
    'Tretman lica',
    50,
    '3500 RSD',
    4,
    'Tretmani',
    'Nega lica prilagođena tipu kože, traje oko 50 minuta.'
  ),
  (
    '00000000-0000-4000-8000-000000000035',
    '00000000-0000-4000-8000-000000000002',
    'Nadogradnja trepavica',
    90,
    '4500 RSD',
    5,
    'Trepavice',
    'Nadogradnja trepavica trepavicu po trepavicu, traje oko sat i po.'
  ),
  (
    '00000000-0000-4000-8000-000000000036',
    '00000000-0000-4000-8000-000000000002',
    'Laminacija trepavica',
    45,
    '2800 RSD',
    6,
    'Trepavice',
    ''
  ),
  (
    '00000000-0000-4000-8000-000000000037',
    '00000000-0000-4000-8000-000000000002',
    'Depilacija nogu',
    40,
    '2200 RSD',
    7,
    'Depilacija',
    ''
  ),
  (
    '00000000-0000-4000-8000-000000000038',
    '00000000-0000-4000-8000-000000000002',
    'Depilacija pazuha',
    20,
    '900 RSD',
    8,
    'Depilacija',
    ''
  )
on conflict (id) do update
set
  name = excluded.name,
  duration = excluded.duration,
  price = excluded.price,
  sort_order = excluded.sort_order,
  category = excluded.category,
  details = excluded.details;

insert into public.employee_services (employee_id, service_id)
values
  ('00000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000031'),
  ('00000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000032'),
  ('00000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000033'),
  ('00000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000035'),
  ('00000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000036'),
  ('00000000-0000-4000-8000-000000000022', '00000000-0000-4000-8000-000000000034'),
  ('00000000-0000-4000-8000-000000000022', '00000000-0000-4000-8000-000000000037'),
  ('00000000-0000-4000-8000-000000000022', '00000000-0000-4000-8000-000000000038')
on conflict (employee_id, service_id) do nothing;
