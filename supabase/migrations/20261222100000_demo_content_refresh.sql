-- The two demo salons, made to look like salons a visitor would believe:
-- the hair demo gets a name and a barber's own words, Studio LUNA gets a
-- photo, a team and a program that match what it offers, and "Čekaju
-- potvrdu" holds a few fresh requests instead of week-old ones.
--
-- Content is matched by workspace and by name, so on a database without the
-- demo salons every statement here changes nothing.

-- ---------------------------------------------------------------------------
-- Barber Studio (the hair demo)
-- ---------------------------------------------------------------------------

update public.site_settings
set salon_name = 'Barber Studio',
    about_text = $about$Barber Studio je berbernica u centru Beograda, u Knez Mihailovoj. Šišanje, fade, brada i brijanje, bez žurbe i bez čekanja u redu.

Radimo klasično i fade šišanje, sređivanje i brijanje brade, brijanje glave i farbanje kose. Pre svakog šišanja kratko popričamo o tome šta želite, da iz stolice ustanete sa frizurom koju i sami možete da održavate.

Termin zakazujete online za manje od minuta, u vreme koje Vama odgovara. Dođete u zakazano vreme i stolica Vas čeka.$about$,
    contact_phone = '+381 61 234 5678',
    promo_text = 'Zimska akcija: fade šišanje za 1.500 RSD do kraja februara.',
    promo_path = 'promo-zima.jpg',
    promo_expires_on = date '2027-02-28',
    updated_at = now()
where workspace_id = '00000000-0000-4000-8000-000000000001';

update public.employees
set about_bio = 'Marko je berberin sa više od 10 godina iskustva. Zanat je učio u beogradskim berbernicama, a usavršavao ga na edukacijama za fade šišanje i oblikovanje brade.'
where workspace_id = '00000000-0000-4000-8000-000000000001'
  and name = 'Marko';

-- Client names typed without č, ć, š, ž and đ.
update public.appointments a
set client_name = fixed.name
from (
  select a2.id,
         string_agg(coalesce(m.fixed, t.token), ' ' order by t.ord) as name
  from public.appointments a2
  cross join lateral unnest(string_to_array(a2.client_name, ' '))
    with ordinality as t(token, ord)
  left join (
    values
      ('Andjelkovic', 'Anđelković'),
      ('Antic', 'Antić'),
      ('Beric', 'Berić'),
      ('Bogdanovic', 'Bogdanović'),
      ('Ciric', 'Ćirić'),
      ('Djordjevic', 'Đorđević'),
      ('Dusan', 'Dušan'),
      ('Ilic', 'Ilić'),
      ('Jaksic', 'Jakšić'),
      ('Jankovic', 'Janković'),
      ('Jevtic', 'Jevtić'),
      ('Jovanovic', 'Jovanović'),
      ('Knezevic', 'Knežević'),
      ('Kostic', 'Kostić'),
      ('Kovacevic', 'Kovačević'),
      ('Lukic', 'Lukić'),
      ('Markovic', 'Marković'),
      ('Milenkovic', 'Milenković'),
      ('Milic', 'Milić'),
      ('Milos', 'Miloš'),
      ('Milosavljevic', 'Milosavljević'),
      ('Milosevic', 'Milošević'),
      ('Nedic', 'Nedić'),
      ('Nikolic', 'Nikolić'),
      ('Obradovic', 'Obradović'),
      ('Obrenovic', 'Obrenović'),
      ('Pavlovic', 'Pavlović'),
      ('Petrovic', 'Petrović'),
      ('Popovic', 'Popović'),
      ('Radic', 'Radić'),
      ('Radojkovic', 'Radojković'),
      ('Ristic', 'Ristić'),
      ('Sasa', 'Saša'),
      ('Savic', 'Savić'),
      ('Simic', 'Simić'),
      ('Srdjan', 'Srđan'),
      ('Stankic', 'Stankić'),
      ('Stankovic', 'Stanković'),
      ('Stojanovic', 'Stojanović'),
      ('Todorovic', 'Todorović'),
      ('Tomic', 'Tomić'),
      ('Uros', 'Uroš'),
      ('Vasiljevic', 'Vasiljević'),
      ('Vukovic', 'Vuković'),
      ('Zeljko', 'Željko'),
      ('Zivkovic', 'Živković')
  ) as m(plain, fixed) on m.plain = t.token
  where a2.workspace_id = '00000000-0000-4000-8000-000000000001'
  group by a2.id
) fixed
where a.id = fixed.id
  and a.client_name is distinct from fixed.name;

-- ---------------------------------------------------------------------------
-- Studio LUNA (the beauty demo)
-- ---------------------------------------------------------------------------

-- hero_path null: the photo that belongs to the salon's colours (a salon
-- interior) in place of one that showed a hairdresser at work.
update public.site_settings
set hero_path = null,
    about_text = $about$Dobrodošli u Studio LUNA, kozmetički studio za negu lica, tela i noktiju u mirnoj, pažljivo uređenoj atmosferi.

Radimo manikir i pedikir, tretmane lica, trepavice i obrve, depilaciju, masažu i šminkanje. Svaki tretman prilagođavamo Vašoj koži i Vašem ritmu. Termin zakazujete online, za manje od minuta.

Radujemo se Vašoj poseti.$about$,
    contact_phone = '+381 62 345 6789',
    promo_text = 'Zimska nega: piling lica + maska za 2.600 RSD do kraja februara.',
    promo_path = null,
    promo_expires_on = date '2027-02-28',
    promo_paused = false,
    loyalty_enabled = true,
    loyalty_starts_on = date '2026-11-01',
    loyalty_ends_on = null,
    loyalty_money_per_point = 2000,
    loyalty_currency = 'RSD',
    loyalty_points_goal = 10,
    loyalty_reward = 'Besplatan manikir',
    updated_at = now()
where workspace_id = '00000000-0000-4000-8000-000000000002';

insert into public.promo_deals (workspace_id, service_id, price, weekdays)
select s.workspace_id, s.id, '2600 RSD', '{}'
from public.services s
where s.workspace_id = '00000000-0000-4000-8000-000000000002'
  and s.name = 'Piling lica + maska'
on conflict (service_id) do update set price = excluded.price;

-- Each employee described by what she does.
update public.employees e
set about_bio = b.bio
from (
  values
    ('Mila', 'Nokti i trepavice. Radi manikir, gel lak, pedikir i izlivanje noktiju, kao i nadogradnju i laminaciju trepavica. Precizan rad i uredne linije.'),
    ('Sara', 'Nega lica i šminka. Tretman bira prema tipu kože, a šminku usklađuje sa prilikom, od dnevne do svečane.'),
    ('Nina', 'Depilacija i tretmani tela. Radi depilaciju voskom, presoterapiju i anticelulit tretmane, pažljivo i bez žurbe.'),
    ('Ivana', 'Obrve i masaža. Oblikuje i laminira obrve tako da prate crte lica, a radi i relaks masažu i masažu leđa.')
) as b(name, bio)
where e.workspace_id = '00000000-0000-4000-8000-000000000002'
  and e.name = b.name;

-- ---------------------------------------------------------------------------
-- Requests that wait for an answer
-- ---------------------------------------------------------------------------

-- Keeps "Čekaju potvrdu" of the demo salons believable: generated requests
-- older than three hours are confirmed, and at most four wait per salon,
-- each sent within the last two and a half hours. Generated rows are the ones
-- whose id is md5(staff || start); a request a visitor made is never touched,
-- and it counts toward the four.
create or replace function public.refresh_demo_requests()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_today date := (timezone('Europe/Belgrade', v_now))::date;
  v_ws uuid;
  v_waiting integer;
  v_rows integer;
  v_made integer := 0;
begin
  for v_ws in
    select id from public.demo_workspaces where kind = 'canonical'
  loop
    update public.appointments a
    set status = 'confirmed'
    where a.workspace_id = v_ws
      and a.status = 'pending'
      and a.staff_id is not null
      and a.created_at < v_now - interval '3 hours'
      and a.id = md5(a.staff_id::text || a.start_time::text)::uuid;

    select count(*)::integer
    into v_waiting
    from public.appointments p
    where p.workspace_id = v_ws
      and p.status = 'pending'
      and p.start_time > v_now;

    update public.appointments a
    set status = 'pending',
        confirmed_at = null,
        created_at = v_now
          - make_interval(mins => (2 + floor(random() * 150))::integer)
    where a.id in (
      select g.id
      from public.appointments g
      where g.workspace_id = v_ws
        and g.status = 'confirmed'
        and g.staff_id is not null
        and g.reminder_sent_at is null
        and g.start_time >= ((v_today + 1) + time '00:00') at time zone 'Europe/Belgrade'
        and g.start_time < ((v_today + 8) + time '00:00') at time zone 'Europe/Belgrade'
        and g.id = md5(g.staff_id::text || g.start_time::text)::uuid
      order by random()
      limit greatest(0, 4 - v_waiting)
    );
    get diagnostics v_rows = row_count;
    v_made := v_made + v_rows;
  end loop;

  return v_made;
end;
$$;

revoke all on function public.refresh_demo_requests() from public;
revoke all on function public.refresh_demo_requests() from anon, authenticated;
grant execute on function public.refresh_demo_requests() to service_role;

-- The nightly fill books everything as confirmed and leaves the waiting
-- requests to refresh_demo_requests(); it used to leave 12% of what it made
-- pending, dated up to a day and a half back, and those then sat for a week.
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

          -- Booked as confirmed; refresh_demo_requests() picks the few that
          -- wait for an answer.
          v_status := 'confirmed';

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

  perform public.refresh_demo_requests();

  return inserted;
end;
$$;

revoke all on function public.fill_demo_calendars(integer) from public;
revoke all on function public.fill_demo_calendars(integer) from anon, authenticated;
grant execute on function public.fill_demo_calendars(integer) to service_role;

select public.refresh_demo_requests();
