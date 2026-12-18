-- Demo salons: keep about 40% of every working day free, so a visitor
-- trying to book always sees open slots. fill_demo_calendars() now tops up
-- to 60% (was 78%) and trims generated future bookings above that.

create or replace function public.fill_demo_calendars(p_days integer default 14)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  inserted integer := 0;
  v_now timestamptz := now();
  v_today date := (timezone('Europe/Belgrade', v_now))::date;
  v_target constant numeric := 0.60;
  v_ws uuid;
  v_day date;
  v_dow smallint;
  v_salon record;
  v_emp record;
  v_from time;
  v_to time;
  v_day_start timestamptz;
  v_day_end timestamptz;
  v_lunch_start timestamptz;
  v_lunch_end timestamptz;
  v_open_min numeric;
  v_booked_min numeric;
  v_cursor timestamptz;
  v_start timestamptz;
  v_end timestamptz;
  v_service record;
  v_client record;
  v_status text;
  v_id uuid;
  v_gen record;
begin
  if p_days is null or p_days < 0 or p_days > 62 then
    raise exception 'p_days must be between 0 and 62';
  end if;

  for v_ws in
    select id from public.demo_workspaces where kind = 'canonical'
  loop
    -- Without past clients there is nobody to book.
    if not exists (
      select 1 from public.appointments a where a.workspace_id = v_ws
    ) then
      continue;
    end if;

    for v_day in
      select generate_series(v_today, v_today + p_days, interval '1 day')::date
    loop
      v_dow := extract(dow from v_day)::smallint;

      -- No row for the day means the salon sets no limit, as in booking.
      select enabled, start_time, end_time
      into v_salon
      from public.salon_hours
      where workspace_id = v_ws and day = v_dow;
      if not found then
        select true as enabled, time '00:00' as start_time, time '23:59' as end_time
        into v_salon;
      elsif not v_salon.enabled then
        continue;
      end if;
      if exists (
        select 1 from public.salon_closed_days d
        where d.workspace_id = v_ws and d.closed_date = v_day
      ) then
        continue;
      end if;

      for v_emp in
        select e.id, h.start_time, h.end_time
        from public.employees e
        join public.employee_hours h
          on h.employee_id = e.id and h.day = v_dow and h.enabled
        where e.workspace_id = v_ws
      loop
        -- Staff hours, kept inside the salon's hours.
        v_from := greatest(v_emp.start_time, v_salon.start_time);
        v_to := least(v_emp.end_time, v_salon.end_time);
        if v_to <= v_from then
          continue;
        end if;

        v_day_start := (v_day + v_from) at time zone 'Europe/Belgrade';
        v_day_end := (v_day + v_to) at time zone 'Europe/Belgrade';
        v_lunch_start := (v_day + time '13:00') at time zone 'Europe/Belgrade';
        v_lunch_end := (v_day + time '13:30') at time zone 'Europe/Belgrade';

        -- Today: only what is still ahead, so nothing lands in the past.
        v_cursor := greatest(
          v_day_start,
          date_trunc('hour', v_now) + interval '1 hour'
        );
        if v_cursor >= v_day_end then
          continue;
        end if;

        v_open_min := extract(epoch from (v_day_end - v_day_start)) / 60;
        select coalesce(sum(extract(epoch from (
                 least(a.end_time, v_day_end) - greatest(a.start_time, v_day_start)
               )) / 60), 0)
        into v_booked_min
        from public.appointments a
        where a.staff_id = v_emp.id
          and a.status not in ('cancelled', 'no_show')
          and a.start_time < v_day_end
          and a.end_time > v_day_start;

        -- Over target (e.g. filled at the old 78%): drop generated rows that
        -- are still ahead, at random, until the day is back at the target.
        -- Generated rows are the ones whose id is md5(staff || start), so
        -- bookings made by real visitors are never touched.
        if v_booked_min > v_open_min * v_target then
          for v_gen in
            select a.id,
                   extract(epoch from (a.end_time - a.start_time)) / 60 as mins
            from public.appointments a
            where a.staff_id = v_emp.id
              and a.status not in ('cancelled', 'no_show')
              and a.start_time >= v_cursor
              and a.start_time < v_day_end
              and a.id = md5(a.staff_id::text || a.start_time::text)::uuid
            order by random()
          loop
            exit when v_booked_min <= v_open_min * v_target;
            delete from public.appointments where id = v_gen.id;
            v_booked_min := v_booked_min - v_gen.mins;
          end loop;
        end if;

        while v_cursor + interval '20 minutes' <= v_day_end
              and v_booked_min < v_open_min * v_target loop
          if v_cursor >= v_lunch_start and v_cursor < v_lunch_end then
            v_cursor := v_lunch_end;
            continue;
          end if;

          -- Leave some gaps so the day looks real and stays bookable.
          if random() < 0.2 then
            v_cursor := v_cursor + interval '15 minutes';
            continue;
          end if;

          select s.id, s.duration
          into v_service
          from public.employee_services es
          join public.services s on s.id = es.service_id
          where es.employee_id = v_emp.id
            and s.workspace_id = v_ws
            and coalesce(s.duration, 0) > 0
            -- Only what still fits under the target, so the last booking
            -- of the day cannot push it well past 60%.
            and s.duration <= v_open_min * v_target - v_booked_min
          order by random()
          limit 1;
          if not found then
            exit;
          end if;

          v_start := v_cursor;
          v_end := v_start + make_interval(mins => v_service.duration);
          if v_end > v_day_end then
            v_cursor := v_cursor + interval '15 minutes';
            continue;
          end if;

          if exists (
            select 1 from public.appointments a
            where a.staff_id = v_emp.id
              and a.status not in ('cancelled', 'no_show')
              and a.start_time < v_end
              and a.end_time > v_start
          ) then
            v_cursor := v_cursor + interval '15 minutes';
            continue;
          end if;

          -- A past client who has nothing else booked that day.
          select c.client_name, c.phone, c.email
          into v_client
          from (
            select distinct on (lower(a.email))
              a.client_name, a.phone, a.email
            from public.appointments a
            where a.workspace_id = v_ws
              and a.email <> ''
            order by lower(a.email), a.created_at
          ) c
          where not exists (
            select 1 from public.appointments a
            where a.workspace_id = v_ws
              and lower(a.email) = lower(c.email)
              and a.status is distinct from 'cancelled'
              and (timezone('Europe/Belgrade', a.start_time))::date = v_day
          )
          order by random()
          limit 1;
          if not found then
            exit;
          end if;

          if v_day > v_today and random() < 0.12 then
            v_status := 'pending';
          else
            v_status := 'confirmed';
          end if;

          v_id := md5(v_emp.id::text || v_start::text)::uuid;

          insert into public.appointments (
            id, workspace_id, client_name, phone, email, service_id, staff_id,
            start_time, end_time, note, status, created_at
          )
          values (
            v_id, v_ws, v_client.client_name, v_client.phone, v_client.email,
            v_service.id, v_emp.id, v_start, v_end, '', v_status,
            v_now - make_interval(mins => (20 + floor(random() * 2000))::integer)
          )
          on conflict do nothing;

          if found then
            insert into public.appointment_services (appointment_id, service_id, sort_order)
            values (v_id, v_service.id, 0)
            on conflict do nothing;
            inserted := inserted + 1;
            v_booked_min := v_booked_min + v_service.duration;
            v_cursor := v_end;
          else
            v_cursor := v_cursor + interval '15 minutes';
          end if;
        end loop;
      end loop;
    end loop;
  end loop;

  return inserted;
end;
$$;

revoke all on function public.fill_demo_calendars(integer) from public;
revoke all on function public.fill_demo_calendars(integer) from anon, authenticated;
grant execute on function public.fill_demo_calendars(integer) to service_role;
