-- "Uvek potvrdi": a salon can have online bookings confirmed at once instead
-- of waiting for the owner. With it on, "Zaposlenog biram sam" decides who
-- takes a booking made for "first available": the owner (it stays without an
-- employee until they pick one, and Telegram reminds them 2h before), or the
-- app (the free employee with the fewest appointments that day).
--
-- Both switches are off by default and both functions keep their signature,
-- so the code already deployed keeps working: it sees no change until a salon
-- turns a switch on.

begin;

alter table public.site_settings
  add column if not exists auto_confirm boolean not null default false,
  add column if not exists manual_staff_choice boolean not null default false;

-- When the owner was reminded on Telegram to pick an employee.
alter table public.appointments
  add column if not exists staff_reminder_sent_at timestamptz;

-- Confirmed appointments nobody is assigned to: the admin list and the
-- reminder both look for them.
create index if not exists appointments_unassigned_confirmed_idx
  on public.appointments (workspace_id, start_time)
  where status = 'confirmed' and staff_id is null;

-- A moved appointment is reminded of its new time: the client by email, the
-- owner about picking an employee.
create or replace function public.set_appointment_reminder_state()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status = 'confirmed'
    and (tg_op = 'INSERT' or old.status is distinct from 'confirmed') then
    new.confirmed_at := now();
  end if;
  if tg_op = 'UPDATE' and new.start_time is distinct from old.start_time then
    new.reminder_sent_at := null;
    new.staff_reminder_sent_at := null;
  end if;
  return new;
end;
$$;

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
  v_auto boolean;
  v_manual boolean;
  v_staff_id uuid := p_staff_id;
  v_status text := 'pending';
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

  select auto_confirm, manual_staff_choice
  into v_auto, v_manual
  from public.site_settings
  where workspace_id = p_workspace_id;

  if coalesce(v_auto, false) then
    v_status := 'confirmed';
    -- Booked for "first available". The owner picks only where there is a
    -- choice to make; otherwise the free candidate with the fewest
    -- appointments that day takes it, the earlier-listed one on a tie.
    if v_staff_id is null and (not coalesce(v_manual, false) or v_candidates = 1) then
      select candidate.id
      into v_staff_id
      from unnest(p_candidate_ids) with ordinality as candidate(id, ord)
      where not exists (
        select 1 from public.appointments busy
        where busy.workspace_id = p_workspace_id
          and busy.staff_id = candidate.id
          and busy.status not in ('cancelled', 'no_show')
          and busy.start_time < p_end
          and busy.end_time > p_start
      )
      order by (
        select count(*) from public.appointments same_day
        where same_day.workspace_id = p_workspace_id
          and same_day.staff_id = candidate.id
          and same_day.status not in ('cancelled', 'no_show')
          and (same_day.start_time at time zone 'Europe/Belgrade')::date
            = (p_start at time zone 'Europe/Belgrade')::date
      ), candidate.ord
      limit 1;
    end if;
  end if;

  insert into public.appointments (
    id, workspace_id, client_name, phone, email, service_id, staff_id,
    start_time, end_time, note, status
  ) values (
    p_id, p_workspace_id, p_client_name, p_phone, p_email, p_service_id, v_staff_id,
    p_start, p_end, p_note, v_status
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
  v_auto boolean;
  v_waits boolean;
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

commit;
