create or replace function public.seed_demo_calendars()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  inserted integer := 0;
  v_today date := (timezone('Europe/Belgrade', now()))::date;
  v_until date := v_today + 7;
  v_ws uuid;
  v_from date;
  v_day date;
  v_emp record;
  v_hours record;
  v_cursor timestamptz;
  v_day_end timestamptz;
  v_lunch_end timestamptz;
  v_start timestamptz;
  v_end timestamptz;
  v_reg record;
  v_walk record;
  v_last date;
  v_status text;
  v_id uuid;
  v_skip numeric;
  v_dur integer;
  v_extra uuid;
begin
  perform setseed(0.42);

  create temporary table seed_regulars (
    workspace_id uuid,
    client_name text,
    phone text,
    email text,
    staff_id uuid,
    service_id uuid,
    extra_service_id uuid,
    duration_min integer,
    cadence integer
  ) on commit drop;

  create temporary table seed_walkins (
    workspace_id uuid,
    client_name text,
    phone text,
    email text
  ) on commit drop;

  -- Hair regulars (Marko)
  insert into seed_regulars
  select
    '00000000-0000-4000-8000-000000000001'::uuid,
    r.client_name, r.phone, r.email,
    '1e47007a-c12a-4ad7-b2c4-3d526a503482'::uuid,
    r.service_id, r.extra_service_id, r.duration_min, r.cadence
  from (
    values
      ('Aleksa Todorovic', '0611112233', 'aleksa.t@example.com', '027ae6b5-6048-42b2-b543-1c2e42813ff2'::uuid, null::uuid, 45, 24),
      ('Ana Nikolic', '0668899001', 'ana.nikolic@example.com', '027ae6b5-6048-42b2-b543-1c2e42813ff2'::uuid, null::uuid, 45, 21),
      ('Andrej Lukic', '0621112233', 'andrej.l@example.com', '027ae6b5-6048-42b2-b543-1c2e42813ff2'::uuid, null::uuid, 45, 28),
      ('Bojan Vukovic', '0625556677', 'bojan.v@example.com', 'f3fbea01-5f99-4f8c-a435-13e905f369d4'::uuid, null::uuid, 30, 28),
      ('Branislav Todorovic', '0625566778', 'branislav.todorovic@example.com', '027ae6b5-6048-42b2-b543-1c2e42813ff2'::uuid, null::uuid, 45, 21),
      ('Darko Milosevic', '0628889900', 'darko.m@example.com', 'f3fbea01-5f99-4f8c-a435-13e905f369d4'::uuid, null::uuid, 30, 25),
      ('Dusan Stankovic', '0616667788', 'dusan.s@example.com', '1d3d8e99-17a1-4778-9b90-082fda55ee1a'::uuid, null::uuid, 20, 14),
      ('Filip Djordjevic', '0614445566', 'filip.d@example.com', '027ae6b5-6048-42b2-b543-1c2e42813ff2'::uuid, null::uuid, 45, 21),
      ('Nemanja Savic', '0613334455', 'nemanja.s@example.com', '027ae6b5-6048-42b2-b543-1c2e42813ff2'::uuid, null::uuid, 45, 28),
      ('Petar Jovanovic', '0611234567', 'petar.jovanovic@example.com', 'f3fbea01-5f99-4f8c-a435-13e905f369d4'::uuid, null::uuid, 30, 30),
      ('Stefan Markovic', '0644445566', 'stefan.m@example.com', '027ae6b5-6048-42b2-b543-1c2e42813ff2'::uuid, null::uuid, 45, 21),
      ('Vuk Andjelkovic', '0617778899', 'vuk.a@example.com', '027ae6b5-6048-42b2-b543-1c2e42813ff2'::uuid, null::uuid, 45, 24),
      ('Zeljko Radic', '0633334455', 'zeljko.r@example.com', 'f3fbea01-5f99-4f8c-a435-13e905f369d4'::uuid, null::uuid, 30, 35),
      ('Luka Ilic', '0643334455', 'luka.i@example.com', '027ae6b5-6048-42b2-b543-1c2e42813ff2'::uuid, '1d3d8e99-17a1-4778-9b90-082fda55ee1a'::uuid, 65, 21),
      ('Milos Kostic', '0648889900', 'milos.k@example.com', '219f1a3b-8ccc-4a08-a3f9-7b99b43fff07'::uuid, null::uuid, 90, 45),
      ('Relja Milic', '0618889900', 'relja.m@example.com', '1d3d8e99-17a1-4778-9b90-082fda55ee1a'::uuid, null::uuid, 20, 14),
      ('Uros Nedic', '0623334455', 'uros.n@example.com', 'f3fbea01-5f99-4f8c-a435-13e905f369d4'::uuid, null::uuid, 30, 21),
      ('Veljko Ristic', '0613344556', 'veljko.ristic@example.com', '027ae6b5-6048-42b2-b543-1c2e42813ff2'::uuid, null::uuid, 45, 28),
      ('Goran Antic', '0631112233', 'goran.a@example.com', '37976a9f-9026-4237-b78b-fc3585463785'::uuid, null::uuid, 30, 21),
      ('Igor Petrovic', '0627778899', 'igor.p@example.com', 'a696b21f-0f9f-4d8a-8ec1-78ac8ababdef'::uuid, null::uuid, 30, 14)
  ) as r(client_name, phone, email, service_id, extra_service_id, duration_min, cadence);

  insert into seed_walkins values
    ('00000000-0000-4000-8000-000000000001', 'Dragan Kostic', '0602113344', 'dragan.kostic@example.com'),
    ('00000000-0000-4000-8000-000000000001', 'Nenad Pavlovic', '0603114455', 'nenad.pavlovic@example.com'),
    ('00000000-0000-4000-8000-000000000001', 'Marko Jaksic', '0604115566', 'marko.jaksic@example.com'),
    ('00000000-0000-4000-8000-000000000001', 'Dejan Simic', '0605116677', 'dejan.simic@example.com'),
    ('00000000-0000-4000-8000-000000000001', 'Vladimir Tomic', '0606117788', 'vladimir.tomic@example.com'),
    ('00000000-0000-4000-8000-000000000001', 'Srdjan Milic', '0607118899', 'srdjan.milic@example.com'),
    ('00000000-0000-4000-8000-000000000001', 'Aleksandar Jevtic', '0608119900', 'aleksandar.jevtic@example.com'),
    ('00000000-0000-4000-8000-000000000001', 'Nikola Beric', '0609120011', 'nikola.beric@example.com'),
    ('00000000-0000-4000-8000-000000000001', 'Mihajlo Petrov', '0610131122', 'mihajlo.petrov@example.com'),
    ('00000000-0000-4000-8000-000000000001', 'David Stankic', '0611142233', 'david.stankic@example.com');

  -- Beauty regulars
  insert into seed_regulars values
    ('00000000-0000-4000-8000-000000000002', 'Ana Jovanović', '+381641111001', 'ana.jovanovic@example.com', '00000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000032', null, 60, 21),
    ('00000000-0000-4000-8000-000000000002', 'Milica Petrović', '+381641111002', 'milica.petrovic@example.com', '00000000-0000-4000-8000-000000000022', '00000000-0000-4000-8000-000000000034', null, 60, 28),
    ('00000000-0000-4000-8000-000000000002', 'Jovana Nikolić', '+381641111003', 'jovana.nikolic@example.com', '00000000-0000-4000-8000-000000000023', '00000000-0000-4000-8000-000000000037', null, 40, 28),
    ('00000000-0000-4000-8000-000000000002', 'Teodora Ilić', '+381641111004', 'teodora.ilic@example.com', '00000000-0000-4000-8000-000000000024', '00000000-0000-4000-8000-000000000046', null, 60, 14),
    ('00000000-0000-4000-8000-000000000002', 'Katarina Đorđević', '+381641111005', 'katarina.djordjevic@example.com', '00000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000035', null, 90, 28),
    ('00000000-0000-4000-8000-000000000002', 'Marija Stojanović', '+381641111006', 'marija.stojanovic@example.com', '00000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000031', null, 45, 21),
    ('00000000-0000-4000-8000-000000000002', 'Ivana Marković', '+381641111007', 'ivana.markovic@example.com', '00000000-0000-4000-8000-000000000024', '00000000-0000-4000-8000-000000000045', null, 45, 28),
    ('00000000-0000-4000-8000-000000000002', 'Jelena Popović', '+381641111008', 'jelena.popovic@example.com', '00000000-0000-4000-8000-000000000022', '00000000-0000-4000-8000-000000000042', null, 40, 21),
    ('00000000-0000-4000-8000-000000000002', 'Sara Lukić', '+381641111009', 'sara.lukic@example.com', '00000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000033', null, 60, 28),
    ('00000000-0000-4000-8000-000000000002', 'Nataša Savić', '+381641111010', 'natasa.savic@example.com', '00000000-0000-4000-8000-000000000023', '00000000-0000-4000-8000-000000000043', null, 30, 28),
    ('00000000-0000-4000-8000-000000000002', 'Dunja Pavlović', '+381641111011', 'dunja.pavlovic@example.com', '00000000-0000-4000-8000-000000000024', '00000000-0000-4000-8000-000000000044', null, 20, 21),
    ('00000000-0000-4000-8000-000000000002', 'Elena Kostić', '+381641111012', 'elena.kostic@example.com', '00000000-0000-4000-8000-000000000022', '00000000-0000-4000-8000-000000000050', null, 45, 21),
    ('00000000-0000-4000-8000-000000000002', 'Sofija Marinović', '0642013344', 'sofija.marinovic@example.com', '00000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000032', null, 60, 21),
    ('00000000-0000-4000-8000-000000000002', 'Helena Vučić', '0642024455', 'helena.vucic@example.com', '00000000-0000-4000-8000-000000000023', '00000000-0000-4000-8000-000000000038', null, 20, 21),
    ('00000000-0000-4000-8000-000000000002', 'Mina Radojević', '0642035566', 'mina.radojevic@example.com', '00000000-0000-4000-8000-000000000024', '00000000-0000-4000-8000-000000000047', null, 30, 14),
    ('00000000-0000-4000-8000-000000000002', 'Lara Nikšić', '0642046677', 'lara.niksic@example.com', '00000000-0000-4000-8000-000000000022', '00000000-0000-4000-8000-000000000034', null, 60, 30);

  insert into seed_walkins values
    ('00000000-0000-4000-8000-000000000002', 'Tamara Gajić', '0643017788', 'tamara.gajic@example.com'),
    ('00000000-0000-4000-8000-000000000002', 'Andrea Belić', '0643028899', 'andrea.belic@example.com'),
    ('00000000-0000-4000-8000-000000000002', 'Kristina Obradović', '0643039900', 'kristina.obradovic@example.com'),
    ('00000000-0000-4000-8000-000000000002', 'Bojana Simić', '0643040011', 'bojana.simic@example.com'),
    ('00000000-0000-4000-8000-000000000002', 'Nevena Tasić', '0643051122', 'nevena.tasic@example.com'),
    ('00000000-0000-4000-8000-000000000002', 'Iva Mladenović', '0643062233', 'iva.mladenovic@example.com'),
    ('00000000-0000-4000-8000-000000000002', 'Sanja Vuletić', '0643073344', 'sanja.vuletic@example.com'),
    ('00000000-0000-4000-8000-000000000002', 'Maja Cvetković', '0643084455', 'maja.cvetkovic@example.com');

  foreach v_ws in array array[
    '00000000-0000-4000-8000-000000000001'::uuid,
    '00000000-0000-4000-8000-000000000002'::uuid
  ]
  loop
    select coalesce(min((timezone('Europe/Belgrade', start_time))::date), v_today - 30)
    into v_from
    from public.appointments
    where workspace_id = v_ws;

    v_day := v_from;
    while v_day <= v_until loop
      if extract(dow from v_day) = 0
         or exists (
           select 1 from public.salon_closed_days d
           where d.workspace_id = v_ws and d.closed_date = v_day
         )
      then
        v_day := v_day + 1;
        continue;
      end if;

      if v_day >= v_today - 30 or v_day > v_today then
        v_skip := 0.16;
      else
        v_skip := 0.48;
      end if;

      for v_emp in
        select id from public.employees where workspace_id = v_ws
      loop
        select enabled, start_time, end_time
        into v_hours
        from public.employee_hours
        where employee_id = v_emp.id and day = extract(dow from v_day)::smallint;
        if not found or not v_hours.enabled then
          continue;
        end if;

        v_cursor := ((v_day + v_hours.start_time) at time zone 'Europe/Belgrade');
        v_day_end := ((v_day + v_hours.end_time) at time zone 'Europe/Belgrade');
        v_lunch_end := ((v_day + time '13:30') at time zone 'Europe/Belgrade');

        while v_cursor + interval '20 minutes' <= v_day_end loop
          if v_cursor >= ((v_day + time '13:00') at time zone 'Europe/Belgrade')
             and v_cursor < v_lunch_end then
            v_cursor := v_lunch_end;
            continue;
          end if;

          if random() < v_skip then
            v_cursor := v_cursor + interval '15 minutes';
            continue;
          end if;

          select r.*
          into v_reg
          from seed_regulars r
          left join lateral (
            select max((timezone('Europe/Belgrade', a.start_time))::date) as d
            from public.appointments a
            where a.workspace_id = r.workspace_id
              and a.phone = r.phone
              and a.status is distinct from 'cancelled'
          ) last_visit on true
          where r.workspace_id = v_ws
            and r.staff_id = v_emp.id
            and not exists (
              select 1 from public.appointments a
              where a.workspace_id = v_ws
                and a.phone = r.phone
                and a.status is distinct from 'cancelled'
                and (timezone('Europe/Belgrade', a.start_time))::date = v_day
            )
            and (
              last_visit.d is null
              or v_day >= last_visit.d + r.cadence
            )
          order by last_visit.d nulls first, random()
          limit 1;

          if not found then
            if random() < 0.35 then
              v_cursor := v_cursor + interval '15 minutes';
              continue;
            end if;
            select * into v_walk
            from seed_walkins w
            where w.workspace_id = v_ws
            order by random()
            limit 1;
            select r.* into v_reg
            from seed_regulars r
            where r.workspace_id = v_ws
            limit 1;
            select s.id, s.duration
            into v_reg.service_id, v_dur
            from public.employee_services es
            join public.services s on s.id = es.service_id
            where es.employee_id = v_emp.id
            order by random()
            limit 1;
            v_reg.client_name := v_walk.client_name;
            v_reg.phone := v_walk.phone;
            v_reg.email := v_walk.email;
            v_reg.staff_id := v_emp.id;
            v_reg.extra_service_id := null;
            v_reg.duration_min := v_dur;
          end if;

          v_dur := coalesce(v_reg.duration_min, 30);
          v_start := v_cursor;
          v_end := v_start + make_interval(mins => v_dur);
          if v_end > v_day_end then
            exit;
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

          if exists (
            select 1 from public.appointments a
            where a.workspace_id = v_ws
              and lower(a.email) = lower(v_reg.email)
              and a.start_time = v_start
              and a.status is distinct from 'cancelled'
          ) then
            v_cursor := v_cursor + interval '15 minutes';
            continue;
          end if;

          if v_end <= now() then
            if random() < 0.07 then
              v_status := 'no_show';
            else
              v_status := 'completed';
            end if;
          elsif v_start <= now() then
            v_status := 'confirmed';
          elsif v_day > v_today and random() < 0.18 then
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
            v_id,
            v_ws,
            v_reg.client_name,
            v_reg.phone,
            v_reg.email,
            v_reg.service_id,
            v_emp.id,
            v_start,
            v_end,
            '',
            v_status,
            least(v_start - interval '18 hours', now() - interval '20 minutes')
          )
          on conflict (id) do nothing;

          if found then
            insert into public.appointment_services (appointment_id, service_id, sort_order)
            values (v_id, v_reg.service_id, 0)
            on conflict do nothing;
            v_extra := v_reg.extra_service_id;
            if v_extra is not null then
              insert into public.appointment_services (appointment_id, service_id, sort_order)
              values (v_id, v_extra, 1)
              on conflict do nothing;
            end if;
            inserted := inserted + 1;
          end if;

          v_cursor := v_end;
        end loop;
      end loop;

      v_day := v_day + 1;
    end loop;
  end loop;

  return inserted;
end;
$$;

revoke all on function public.seed_demo_calendars() from public;
revoke all on function public.seed_demo_calendars() from anon, authenticated;
grant execute on function public.seed_demo_calendars() to postgres, service_role;

select public.seed_demo_calendars();

drop function public.seed_demo_calendars();
