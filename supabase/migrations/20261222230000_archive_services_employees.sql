-- A service or an employee the salon removes is archived, not deleted.
--
-- Until now a service that had ever been the first in an appointment could
-- not be deleted at all, one that had only been an extra took its price out
-- of the old appointments with it, and an employee took their ratings along
-- and left the old appointments without a name. Now the row stays and
-- archived_at says since when it is no longer offered: the past keeps its
-- names, prices and ratings, and the owner can bring it back.
--
-- Everything here only adds, so the code already deployed keeps working. It
-- does not know about the archive, though: it still offers what is archived.

begin;

alter table public.services
  add column if not exists archived_at timestamptz;
alter table public.employees
  add column if not exists archived_at timestamptz;

comment on column public.services.archived_at is
  'Since when the service is no longer offered; null while it is.';
comment on column public.employees.archived_at is
  'Since when the employee no longer works in the salon; null while they do.';

-- A service that is written into an appointment cannot be deleted, whoever
-- tries. Checked at the end of the transaction, because deleting a whole
-- salon removes its services and its appointments in no particular order.
alter table public.appointment_services
  drop constraint appointment_services_service_id_fkey,
  add constraint appointment_services_service_id_fkey
    foreign key (service_id) references public.services (id)
    on delete no action deferrable initially deferred;

-- Answers archived, missing, or last when the salon would be left without
-- any. Appointments already booked for the service stay as they are.
create or replace function public.archive_service(
  p_workspace_id uuid,
  p_service_id uuid
)
returns text
language plpgsql
set search_path = public
as $$
begin
  -- The lock every booking takes, so that two at once cannot archive the
  -- last two services.
  perform pg_advisory_xact_lock(hashtext(p_workspace_id::text));

  if not exists (
    select 1 from public.services
    where id = p_service_id
      and workspace_id = p_workspace_id
      and archived_at is null
  ) then
    return 'missing';
  end if;
  if not exists (
    select 1 from public.services
    where workspace_id = p_workspace_id
      and id <> p_service_id
      and archived_at is null
  ) then
    return 'last';
  end if;

  delete from public.promo_deals
  where workspace_id = p_workspace_id and service_id = p_service_id;

  update public.services
  set archived_at = now()
  where id = p_service_id;

  return 'archived';
end;
$$;

revoke all on function public.archive_service(uuid, uuid) from public, anon, authenticated;
grant execute on function public.archive_service(uuid, uuid) to postgres, service_role;

-- The same answers. What is still ahead stays in the calendar without an
-- employee, for the owner to give to somebody; what has passed keeps the
-- name. The personal link stops working at once.
create or replace function public.archive_employee(
  p_workspace_id uuid,
  p_employee_id uuid
)
returns text
language plpgsql
set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtext(p_workspace_id::text));

  if not exists (
    select 1 from public.employees
    where id = p_employee_id
      and workspace_id = p_workspace_id
      and archived_at is null
  ) then
    return 'missing';
  end if;
  if not exists (
    select 1 from public.employees
    where workspace_id = p_workspace_id
      and id <> p_employee_id
      and archived_at is null
  ) then
    return 'last';
  end if;

  update public.appointments
  set staff_id = null
  where workspace_id = p_workspace_id
    and staff_id = p_employee_id
    and status in ('pending', 'confirmed')
    and start_time > now();

  delete from public.employee_access where employee_id = p_employee_id;

  update public.employees
  set archived_at = now()
  where id = p_employee_id;

  return 'archived';
end;
$$;

revoke all on function public.archive_employee(uuid, uuid) from public, anon, authenticated;
grant execute on function public.archive_employee(uuid, uuid) to postgres, service_role;

-- Somebody may be booking with the employee at the very moment they are
-- archived. The booking waits for the lock and is then refused here, the
-- same way as when the time has just been taken.
create or replace function public.refuse_archived_staff()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if exists (
    select 1 from public.employees
    where id = new.staff_id and archived_at is not null
  ) then
    raise exception 'slot_taken' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.refuse_archived_staff() from public, anon, authenticated;

create or replace trigger appointments_archived_staff
before insert or update of staff_id, start_time on public.appointments
for each row
when (
  new.staff_id is not null
  and new.status in ('pending', 'confirmed')
  and new.start_time > now()
)
execute function public.refuse_archived_staff();

-- A copy of a demo salon keeps what is archived as archived, since its past
-- appointments need it; a new client salon starts without it. The demo
-- calendars are filled only with what is offered. Each of these long
-- functions is otherwise left as it is; if one no longer has the text to
-- change, the whole migration is refused.
do $$
declare
  v_item record;
  v_source text;
begin
  for v_item in
    select *
    from (values
      (
        'public.copy_workspace_content(uuid, uuid, boolean, boolean)',
        E'from public.services\n    where workspace_id = src;',
        E'from public.services\n    where workspace_id = src\n      and (p_demo_data or archived_at is null);'
      ),
      (
        'public.copy_workspace_content(uuid, uuid, boolean, boolean)',
        E'from public.employees\n    where workspace_id = src;',
        E'from public.employees\n    where workspace_id = src\n      and (p_demo_data or archived_at is null);'
      ),
      (
        'public.copy_workspace_content(uuid, uuid, boolean, boolean)',
        E'sort_order, category, details, created_at\n    )\n    select m.new_id, dest, s.name, s.duration, s.price, s.sort_order, s.category, s.details, now()',
        E'sort_order, category, details, created_at, archived_at\n    )\n    select m.new_id, dest, s.name, s.duration, s.price, s.sort_order, s.category, s.details, now(), s.archived_at'
      ),
      (
        'public.copy_workspace_content(uuid, uuid, boolean, boolean)',
        E'photo_path, about_bio, created_at\n    )\n    select m.new_id, dest, e.name, e.description, null, e.about_bio, now()',
        E'photo_path, about_bio, created_at, archived_at\n    )\n    select m.new_id, dest, e.name, e.description, null, e.about_bio, now(), e.archived_at'
      ),
      (
        'public.fill_demo_calendars(integer)',
        E'where e.workspace_id = v_ws\n',
        E'where e.workspace_id = v_ws\n          and e.archived_at is null\n'
      ),
      (
        'public.fill_demo_calendars(integer)',
        E'and s.workspace_id = v_ws\n',
        E'and s.workspace_id = v_ws\n            and s.archived_at is null\n'
      )
    ) as item (signature, before, after)
  loop
    v_source := pg_get_functiondef(v_item.signature::regprocedure);
    if position(v_item.after in v_source) > 0 then
      continue;
    end if;
    if (length(v_source) - length(replace(v_source, v_item.before, '')))
      <> length(v_item.before) then
      raise exception 'unexpected body of %', v_item.signature;
    end if;
    execute replace(v_source, v_item.before, v_item.after);
  end loop;
end;
$$;

notify pgrst, 'reload schema';

commit;
