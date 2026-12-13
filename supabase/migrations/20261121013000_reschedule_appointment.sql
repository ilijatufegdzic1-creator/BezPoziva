-- Reschedules share book_appointment's workspace lock and overlap rules so a
-- moved appointment can never land on top of another booking. book_appointment
-- now only treats a repeated id as an idempotent retry when it is the same
-- request; any other id collision is reported as a conflict.

create or replace function public.book_appointment(
  p_id uuid,
  p_workspace_id uuid,
  p_client_name text,
  p_phone text,
  p_email text,
  p_service_id uuid,
  p_service_ids uuid[],
  p_staff_id uuid,
  p_start timestamptz,
  p_end timestamptz,
  p_note text,
  p_candidate_ids uuid[]
)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_assigned integer;
  v_unassigned integer;
  v_candidates integer;
begin
  if exists (select 1 from public.appointments where id = p_id) then
    if exists (
      select 1 from public.appointments
      where id = p_id
        and workspace_id = p_workspace_id
        and start_time = p_start
        and phone = p_phone
    ) then
      return;
    end if;
    raise exception 'slot_taken' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_workspace_id::text));

  perform 1
  from public.appointments
  where workspace_id = p_workspace_id
    and status not in ('cancelled', 'no_show')
    and start_time < p_end
    and end_time > p_start
  for update;

  select
    count(distinct staff_id) filter (where staff_id = any (p_candidate_ids)),
    count(*) filter (where staff_id is null)
  into v_assigned, v_unassigned
  from public.appointments
  where workspace_id = p_workspace_id
    and status not in ('cancelled', 'no_show')
    and start_time < p_end
    and end_time > p_start;

  v_candidates := coalesce(array_length(p_candidate_ids, 1), 0);

  if p_staff_id is not null and not (p_staff_id = any (p_candidate_ids)) then
    raise exception 'slot_taken' using errcode = 'P0001';
  end if;

  if v_candidates - coalesce(v_assigned, 0) - coalesce(v_unassigned, 0) <= 0 then
    raise exception 'slot_taken' using errcode = 'P0001';
  end if;

  if p_staff_id is not null and exists (
    select 1 from public.appointments
    where workspace_id = p_workspace_id
      and staff_id = p_staff_id
      and status not in ('cancelled', 'no_show')
      and start_time < p_end
      and end_time > p_start
  ) then
    raise exception 'slot_taken' using errcode = 'P0001';
  end if;

  insert into public.appointments (
    id, workspace_id, client_name, phone, email, service_id, staff_id,
    start_time, end_time, note, status
  ) values (
    p_id, p_workspace_id, p_client_name, p_phone, p_email, p_service_id, p_staff_id,
    p_start, p_end, p_note, 'pending'
  );

  insert into public.appointment_services (appointment_id, service_id, sort_order)
  select p_id, item.service_id, (item.ord - 1)::integer
  from unnest(p_service_ids) with ordinality as item(service_id, ord);
end;
$$;

create or replace function public.reschedule_appointment(
  p_id uuid,
  p_workspace_id uuid,
  p_start timestamptz,
  p_end timestamptz,
  p_candidate_ids uuid[],
  p_client_request boolean default false
)
returns boolean
language plpgsql
set search_path = public
as $$
declare
  v_staff_id uuid;
  v_assigned integer;
  v_unassigned integer;
  v_candidates integer;
begin
  if p_end <= p_start then
    raise exception 'invalid_range' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_workspace_id::text));

  select staff_id into v_staff_id
  from public.appointments
  where id = p_id
    and workspace_id = p_workspace_id
    and status = 'confirmed'
  for update;
  if not found then
    return false;
  end if;

  select
    count(distinct staff_id) filter (where staff_id = any (p_candidate_ids)),
    count(*) filter (where staff_id is null)
  into v_assigned, v_unassigned
  from public.appointments
  where workspace_id = p_workspace_id
    and id <> p_id
    and status not in ('cancelled', 'no_show')
    and start_time < p_end
    and end_time > p_start;

  v_candidates := coalesce(array_length(p_candidate_ids, 1), 0);

  if v_staff_id is not null and not (v_staff_id = any (p_candidate_ids)) then
    raise exception 'slot_taken' using errcode = 'P0001';
  end if;

  if v_candidates - coalesce(v_assigned, 0) - coalesce(v_unassigned, 0) <= 0 then
    raise exception 'slot_taken' using errcode = 'P0001';
  end if;

  if v_staff_id is not null and exists (
    select 1 from public.appointments
    where workspace_id = p_workspace_id
      and id <> p_id
      and staff_id = v_staff_id
      and status not in ('cancelled', 'no_show')
      and start_time < p_end
      and end_time > p_start
  ) then
    raise exception 'slot_taken' using errcode = 'P0001';
  end if;

  update public.appointments
  set
    start_time = p_start,
    end_time = p_end,
    status = case when p_client_request then 'pending' else status end,
    client_reschedule_requested = case
      when p_client_request then true
      else client_reschedule_requested
    end
  where id = p_id;

  return true;
end;
$$;

revoke all on function public.reschedule_appointment(uuid, uuid, timestamptz, timestamptz, uuid[], boolean) from public;
revoke all on function public.reschedule_appointment(uuid, uuid, timestamptz, timestamptz, uuid[], boolean) from anon, authenticated;
grant execute on function public.reschedule_appointment(uuid, uuid, timestamptz, timestamptz, uuid[], boolean) to postgres, service_role;
