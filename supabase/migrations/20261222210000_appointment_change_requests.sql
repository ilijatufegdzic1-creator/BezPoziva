-- A client who asks for another time keeps the old one until the salon says.
--
-- Until now the request moved the appointment itself and put it back on
-- hold: the client was left without the old time before the new one was
-- accepted. Now the request is a row of its own. It waits at the new time and
-- so holds it (everything that looks for free time already counts waiting
-- rows), while the appointment stays confirmed where it was.
--
--   change_of         the appointment this row asks to move
--   change_from       when that appointment starts, for "from 10:30 to 12:00"
--   change_expires_at until when the salon can answer
--
-- An answer always deletes the request: accepted, the appointment itself
-- moves, so its id, the client's link and the prices stay; turned down or
-- unanswered, nothing else changes.
--
-- reschedule_appointment stays as it is, so the code already deployed keeps
-- working.

begin;

alter table public.appointments
  add column if not exists change_of uuid
    references public.appointments (id) on delete cascade,
  add column if not exists change_from timestamptz,
  add column if not exists change_expires_at timestamptz;

comment on column public.appointments.change_of is
  'Set on a client''s request for another time: the appointment it would move.';

-- One request at a time for an appointment.
create unique index if not exists appointments_change_of_key
  on public.appointments (change_of)
  where change_of is not null;

-- When the appointment is cancelled, or the salon itself moves it, there is
-- nothing left to answer.
create or replace function public.drop_appointment_change()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  delete from public.appointments where change_of = new.id;
  return new;
end;
$$;

revoke all on function public.drop_appointment_change() from public;
revoke all on function public.drop_appointment_change() from anon, authenticated;

create or replace trigger appointments_drop_change
before update of status, start_time on public.appointments
for each row
when (
  old.change_of is null
  and old.status = 'confirmed'
  and (
    new.status is distinct from old.status
    or new.start_time is distinct from old.start_time
  )
)
execute function public.drop_appointment_change();

-- A client asks for another time. Answers with the outcome:
--   moved          the salon confirms at once, the appointment is moved
--   waiting        the request is saved; change_id is its row
--   already_waiting an earlier request has no answer yet
--   not_confirmed  the appointment is not one that can be moved
-- and raises slot_taken when the new time is not free.
create or replace function public.request_appointment_change(
  p_id uuid,
  p_workspace_id uuid,
  p_start timestamptz,
  p_end timestamptz,
  p_candidate_ids uuid[],
  p_expires_at timestamptz
)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_row public.appointments%rowtype;
  v_auto boolean;
  v_assigned integer;
  v_unassigned integer;
  v_change_id uuid;
begin
  if p_end <= p_start then
    raise exception 'invalid_range' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_workspace_id::text));

  select * into v_row
  from public.appointments
  where id = p_id
    and workspace_id = p_workspace_id
    and status = 'confirmed'
    and change_of is null
  for update;
  if not found then
    return jsonb_build_object('outcome', 'not_confirmed');
  end if;

  if exists (
    select 1 from public.appointments
    where change_of = p_id and status = 'pending' and change_expires_at > now()
  ) then
    return jsonb_build_object('outcome', 'already_waiting');
  end if;
  delete from public.appointments where change_of = p_id;

  select auto_confirm into v_auto
  from public.site_settings
  where workspace_id = p_workspace_id;

  if coalesce(v_auto, false) then
    if public.reschedule_appointment(
      p_id, p_workspace_id, p_start, p_end, p_candidate_ids, true
    ) then
      return jsonb_build_object('outcome', 'moved');
    end if;
    return jsonb_build_object('outcome', 'not_confirmed');
  end if;

  -- The same check as in reschedule_appointment: the appointment itself is
  -- not in the way of its own new time.
  if v_row.staff_id is not null
    and not (v_row.staff_id = any (p_candidate_ids)) then
    raise exception 'slot_taken' using errcode = 'P0001';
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

  if coalesce(array_length(p_candidate_ids, 1), 0)
    - coalesce(v_assigned, 0) - coalesce(v_unassigned, 0) <= 0 then
    raise exception 'slot_taken' using errcode = 'P0001';
  end if;

  if v_row.staff_id is not null and exists (
    select 1 from public.appointments
    where workspace_id = p_workspace_id
      and id <> p_id
      and staff_id = v_row.staff_id
      and status not in ('cancelled', 'no_show')
      and start_time < p_end
      and end_time > p_start
  ) then
    raise exception 'slot_taken' using errcode = 'P0001';
  end if;

  insert into public.appointments (
    workspace_id, client_name, phone, email, service_id, staff_id,
    start_time, end_time, note, status, client_reschedule_requested,
    change_of, change_from, change_expires_at
  )
  values (
    v_row.workspace_id, v_row.client_name, v_row.phone, v_row.email,
    v_row.service_id, v_row.staff_id, p_start, p_end, v_row.note,
    'pending', true, v_row.id, v_row.start_time, p_expires_at
  )
  returning id into v_change_id;

  insert into public.appointment_services
    (appointment_id, service_id, sort_order, price)
  select v_change_id, service_id, sort_order, price
  from public.appointment_services
  where appointment_id = p_id;

  return jsonb_build_object('outcome', 'waiting', 'change_id', v_change_id);
end;
$$;

revoke all on function public.request_appointment_change(uuid, uuid, timestamptz, timestamptz, uuid[], timestamptz) from public;
revoke all on function public.request_appointment_change(uuid, uuid, timestamptz, timestamptz, uuid[], timestamptz) from anon, authenticated;
grant execute on function public.request_appointment_change(uuid, uuid, timestamptz, timestamptz, uuid[], timestamptz) to postgres, service_role;

-- The salon accepts: the appointment takes the time of the request, and the
-- request goes away. Returns the appointment's id, or null when there is
-- nothing to accept any more. Whether the time is still free is the
-- caller's to check, since the salon may accept an overlap.
create or replace function public.accept_appointment_change(
  p_change_id uuid,
  p_workspace_id uuid,
  p_staff_id uuid default null
)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_change public.appointments%rowtype;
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

  perform 1
  from public.appointments
  where id = v_change.change_of
    and status = 'confirmed'
  for update;
  if not found then
    return null;
  end if;

  -- First, so that it does not stand in the way of its own time.
  delete from public.appointments where id = v_change.id;

  update public.appointments
  set
    start_time = v_change.start_time,
    end_time = v_change.end_time,
    staff_id = coalesce(p_staff_id, v_change.staff_id, staff_id),
    client_reschedule_requested = false,
    -- The client is emailed the new time now, so a reminder due the same
    -- minute would only repeat it.
    confirmed_at = now()
  where id = v_change.change_of;

  return v_change.change_of;
end;
$$;

revoke all on function public.accept_appointment_change(uuid, uuid, uuid) from public;
revoke all on function public.accept_appointment_change(uuid, uuid, uuid) from anon, authenticated;
grant execute on function public.accept_appointment_change(uuid, uuid, uuid) to postgres, service_role;

-- A request is not one more appointment: the client list, the statistics and
-- the copies of a demo salon leave it out. Each of these long functions gets
-- one more condition and is otherwise left as it is; if one no longer has the
-- line the condition goes after, the whole migration is refused.
do $$
declare
  v_item record;
  v_source text;
begin
  for v_item in
    select *
    from (values
      (
        'public.list_clients(uuid, text, integer, integer, text)',
        E'from public.appointments a\n    where a.workspace_id = p_workspace_id',
        E'\n      and a.change_of is null'
      ),
      (
        'public.workspace_week_stats(uuid, date, date, uuid, boolean)',
        E'and a.status <> ''cancelled''',
        E'\n      and a.change_of is null'
      ),
      (
        'public.copy_workspace_content(uuid, uuid, boolean, boolean)',
        E'from public.appointments\n    where workspace_id = src',
        E'\n      and change_of is null'
      )
    ) as item (signature, line, added)
  loop
    v_source := pg_get_functiondef(v_item.signature::regprocedure);
    if position(v_item.line || v_item.added in v_source) > 0 then
      continue;
    end if;
    if (length(v_source) - length(replace(v_source, v_item.line, '')))
      <> length(v_item.line) then
      raise exception 'unexpected body of %', v_item.signature;
    end if;
    execute replace(v_source, v_item.line, v_item.line || v_item.added);
  end loop;
end;
$$;

commit;
