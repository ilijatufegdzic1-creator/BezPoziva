-- The beauty demo takes the marketing site's colours: cream background and
-- plum accent (the "Šljiva" preset). Fonts and the hero photo stay.
-- Guests' sandbox copies of the beauty demo follow, but only those still on
-- the old colours: a guest who picked their own keeps them. Sandboxes keep
-- no link to their source, so the salon name tells beauty copies apart.

update public.site_settings
set background = '#f5e8cc',
    accent = '#55263d',
    updated_at = now()
where workspace_id = '00000000-0000-4000-8000-000000000002';

update public.site_settings s
set background = '#f5e8cc',
    accent = '#55263d',
    updated_at = now()
from public.demo_workspaces w
where w.id = s.workspace_id
  and w.kind = 'sandbox'
  and lower(s.background) = '#0f0a0d'
  and lower(s.accent) = '#f499a1'
  and s.salon_name = (
    select salon_name
    from public.site_settings
    where workspace_id = '00000000-0000-4000-8000-000000000002'
  );
