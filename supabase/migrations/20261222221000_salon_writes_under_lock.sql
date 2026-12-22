-- What the salon writes into its calendar takes the same lock as a client's
-- booking, and looks for an overlap again once it has it. Before, the app
-- looked and then wrote in two steps, so a client booking in between could
-- end up on top of the salon's own appointment. The salon may still accept an
-- overlap it was shown: p_allow_overlap.
--
-- The new arguments of the two functions that already existed have defaults
-- that keep the code already deployed working as it did.

begin;

-- Whether the employee has another appointment in that time. Without an
-- employee the answer is no: such an appointment is on nobody's calendar yet.
create or replace function public.staff_has_overlap(
  p_workspace_id uuid,
  p_staff_id uuid,
  p_start timestamptz,
  p_end timestamptz,
  p_except uuid[]
)
returns boolean
language sql
stable
set search_path = public
as $$
  select exists (
    select 1 from public.appointments
    where workspace_id = p_workspace_id
      and staff_id = p_staff_id
      and not (id = any (p_except))
      and status not in ('cancelled', 'no_show')
      and start_time < p_end
      and end_time > p_start
  );
$$;

revoke all on function public.staff_has_overlap(uuid, uuid, timestamptz, timestamptz, uuid[]) from public;
revoke all on function public.staff_has_overlap(uuid, uuid, timestamptz, timestamptz, uuid[]) from anon, authenticated;
grant execute on function public.staff_has_overlap(uuid, uuid, timestamptz, timestamptz, uuid[]) to postgres, service_role;

-- An appointment the salon writes in itself, confirmed at once.
-- Answers saved or overlap.
create or replace function public.add_salon_appointment(
  p_id uuid,
  p_workspace_id uuid,
  p_client_name text,
  p_phone text,
  p_email text,
  p_service_ids uuid[],
  p_staff_id uuid,
  p_start timestamptz,
  p_end timestamptz,
  p_note text,
  p_manage_token text,
  p_allow_overlap boolean
)
returns text
language plpgsql
set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtext(p_workspace_id::text));

  if not p_allow_overlap and public.staff_has_overlap(
    p_workspace_id, p_staff_id, p_start, p_end, array[p_id]
  ) then
    return 'overlap';
  end if;

  insert into public.appointments (
    id, workspace_id, client_name, phone, email, service_id, staff_id,
    start_time, end_time, note, status, manage_token
  ) values (
    p_id, p_workspace_id, p_client_name, p_phone, p_email, p_service_ids[1],
    p_staff_id, p_start, p_end, p_note, 'confirmed', p_manage_token
  );

  insert into public.appointment_services (appointment_id, service_id, sort_order)
  select p_id, item.service_id, (item.ord - 1)::integer
  from unnest(p_service_ids) with ordinality as item(service_id, ord);

  return 'saved';
end;
$$;

revoke all on function public.add_salon_appointment(uuid, uuid, text, text, text, uuid[], uuid, timestamptz, timestamptz, text, text, boolean) from public;
revoke all on function public.add_salon_appointment(uuid, uuid, text, text, text, uuid[], uuid, timestamptz, timestamptz, text, text, boolean) from anon, authenticated;
grant execute on function public.add_salon_appointment(uuid, uuid, text, text, text, uuid[], uuid, timestamptz, timestamptz, text, text, boolean) to postgres, service_role;

-- Confirms a waiting reservation, giving it to p_staff_id when there is one.
-- Answers saved, overlap, or gone when it no longer waits.
create or replace function public.confirm_appointment(
  p_id uuid,
  p_workspace_id uuid,
  p_staff_id uuid,
  p_manage_token text,
  p_allow_overlap boolean
)
returns text
language plpgsql
set search_path = public
as $$
declare
  v_row public.appointments%rowtype;
  v_staff_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext(p_workspace_id::text));

  select * into v_row
  from public.appointments
  where id = p_id
    and workspace_id = p_workspace_id
    and status = 'pending'
    and change_of is null
  for update;
  if not found then
    return 'gone';
  end if;

  v_staff_id := coalesce(p_staff_id, v_row.staff_id);
  if not p_allow_overlap and public.staff_has_overlap(
    p_workspace_id, v_staff_id, v_row.start_time, v_row.end_time, array[p_id]
  ) then
    return 'overlap';
  end if;

  update public.appointments
  set
    status = 'confirmed',
    staff_id = v_staff_id,
    manage_token = p_manage_token,
    client_reschedule_requested = false
  where id = p_id;

  return 'saved';
end;
$$;

revoke all on function public.confirm_appointment(uuid, uuid, uuid, text, boolean) from public;
revoke all on function public.confirm_appointment(uuid, uuid, uuid, text, boolean) from anon, authenticated;
grant execute on function public.confirm_appointment(uuid, uuid, uuid, text, boolean) to postgres, service_role;

-- Gives a confirmed appointment without an employee to one.
-- Answers saved, overlap, or gone when it already has one or is off.
create or replace function public.assign_appointment_staff(
  p_id uuid,
  p_workspace_id uuid,
  p_staff_id uuid,
  p_allow_overlap boolean
)
returns text
language plpgsql
set search_path = public
as $$
declare
  v_row public.appointments%rowtype;
begin
  perform pg_advisory_xact_lock(hashtext(p_workspace_id::text));

  select * into v_row
  from public.appointments
  where id = p_id
    and workspace_id = p_workspace_id
    and staff_id is null
    and status in ('confirmed', 'completed')
  for update;
  if not found then
    return 'gone';
  end if;

  if not p_allow_overlap and public.staff_has_overlap(
    p_workspace_id, p_staff_id, v_row.start_time, v_row.end_time, array[p_id]
  ) then
    return 'overlap';
  end if;

  update public.appointments set staff_id = p_staff_id where id = p_id;

  return 'saved';
end;
$$;

revoke all on function public.assign_appointment_staff(uuid, uuid, uuid, boolean) from public;
revoke all on function public.assign_appointment_staff(uuid, uuid, uuid, boolean) from anon, authenticated;
grant execute on function public.assign_appointment_staff(uuid, uuid, uuid, boolean) to postgres, service_role;

-- As before, and now also for a reservation that still waits: p_from_status
-- says which of the two is expected. An appointment and its client's request
-- for another time are not in each other's way.
drop function public.reschedule_appointment(uuid, uuid, timestamptz, timestamptz, uuid[], boolean);

create function public.reschedule_appointment(
  p_id uuid,
  p_workspace_id uuid,
  p_start timestamptz,
  p_end timestamptz,
  p_candidate_ids uuid[],
  p_client_request boolean default false,
  p_from_status text default 'confirmed'
)
returns boolean
language plpgsql
set search_path = public
as $$
declare
  v_staff_id uuid;
  v_change_of uuid;
  v_assigned integer;
  v_unassigned integer;
  v_candidates integer;
  v_auto boolean;
  v_waits boolean;
begin
  if p_end <= p_start then
    raise exception 'invalid_range' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_workspace_id::text));

  select staff_id, change_of into v_staff_id, v_change_of
  from public.appointments
  where id = p_id
    and workspace_id = p_workspace_id
    and status = p_from_status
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
    and id is distinct from v_change_of
    and change_of is distinct from p_id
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
      and id is distinct from v_change_of
      and change_of is distinct from p_id
      and staff_id = v_staff_id
      and status not in ('cancelled', 'no_show')
      and start_time < p_end
      and end_time > p_start
  ) then
    raise exception 'slot_taken' using errcode = 'P0001';
  end if;

  select auto_confirm into v_auto
  from public.site_settings
  where workspace_id = p_workspace_id;

  -- A client's new time waits for the owner, unless the salon confirms
  -- everything at once: then it simply stays confirmed.
  v_waits := p_client_request and not coalesce(v_auto, false);

  update public.appointments
  set
    start_time = p_start,
    end_time = p_end,
    status = case when v_waits then 'pending' else status end,
    client_reschedule_requested = case
      when v_waits then true
      else client_reschedule_requested
    end,
    -- The client is emailed the new time now, so a reminder due the same
    -- minute would only repeat it.
    confirmed_at = case
      when p_client_request and not v_waits then now()
      else confirmed_at
    end
  where id = p_id;

  return true;
end;
$$;

revoke all on function public.reschedule_appointment(uuid, uuid, timestamptz, timestamptz, uuid[], boolean, text) from public;
revoke all on function public.reschedule_appointment(uuid, uuid, timestamptz, timestamptz, uuid[], boolean, text) from anon, authenticated;
grant execute on function public.reschedule_appointment(uuid, uuid, timestamptz, timestamptz, uuid[], boolean, text) to postgres, service_role;

-- As before, and now it can refuse an overlap itself (raises overlap).
drop function public.accept_appointment_change(uuid, uuid, uuid);

create function public.accept_appointment_change(
  p_change_id uuid,
  p_workspace_id uuid,
  p_staff_id uuid default null,
  p_allow_overlap boolean default true
)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_change public.appointments%rowtype;
  v_staff_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext(p_workspace_id::text));

  select * into v_change
  from public.appointments
  where id = p_change_id
    and workspace_id = p_workspace_id
    and status = 'pending'
    and change_of is not null
  for update;
  if not found then
    return null;
  end if;

  select staff_id into v_staff_id
  from public.appointments
  where id = v_change.change_of
    and status = 'confirmed'
  for update;
  if not found then
    return null;
  end if;

  v_staff_id := coalesce(p_staff_id, v_change.staff_id, v_staff_id);
  if not p_allow_overlap and public.staff_has_overlap(
    p_workspace_id, v_staff_id, v_change.start_time, v_change.end_time,
    array[v_change.id, v_change.change_of]
  ) then
    raise exception 'overlap' using errcode = 'P0001';
  end if;

  -- First, so that it does not stand in the way of its own time.
  delete from public.appointments where id = v_change.id;

  update public.appointments
  set
    start_time = v_change.start_time,
    end_time = v_change.end_time,
    staff_id = v_staff_id,
    client_reschedule_requested = false,
    -- The client is emailed the new time now, so a reminder due the same
    -- minute would only repeat it.
    confirmed_at = now()
  where id = v_change.change_of;

  return v_change.change_of;
end;
$$;

revoke all on function public.accept_appointment_change(uuid, uuid, uuid, boolean) from public;
revoke all on function public.accept_appointment_change(uuid, uuid, uuid, boolean) from anon, authenticated;
grant execute on function public.accept_appointment_change(uuid, uuid, uuid, boolean) to postgres, service_role;

notify pgrst, 'reload schema';

commit;
