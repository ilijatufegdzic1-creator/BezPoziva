alter table public.employees
  add column if not exists description text not null default '';

update public.employees
set description = 'Nokti, trepavice'
where id = '00000000-0000-4000-8000-000000000021'
  and workspace_id = '00000000-0000-4000-8000-000000000002';

update public.employees
set description = 'Lice, šminkanje'
where id = '00000000-0000-4000-8000-000000000022'
  and workspace_id = '00000000-0000-4000-8000-000000000002';

update public.employees
set description = 'Depilacija, telo'
where id = '00000000-0000-4000-8000-000000000023'
  and workspace_id = '00000000-0000-4000-8000-000000000002';

update public.employees
set description = 'Obrve, masaža'
where id = '00000000-0000-4000-8000-000000000024'
  and workspace_id = '00000000-0000-4000-8000-000000000002';
