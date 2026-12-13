drop policy if exists appointments_public_insert on public.appointments;
revoke insert on public.appointments from anon, authenticated;

delete from public.appointments
where service_id is not null
  and service_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';

alter table public.appointments
  alter column service_id type uuid using service_id::uuid;

alter table public.appointments
  add constraint appointments_service_id_fkey
  foreign key (service_id) references public.services (id) on delete restrict;

create index if not exists appointments_service_id_idx
  on public.appointments (service_id);

create index if not exists employee_services_service_id_idx
  on public.employee_services (service_id);
