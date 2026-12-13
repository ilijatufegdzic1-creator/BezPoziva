alter table public.appointment_services
  drop constraint appointment_services_service_id_fkey,
  add constraint appointment_services_service_id_fkey
    foreign key (service_id) references public.services(id) on delete cascade;
