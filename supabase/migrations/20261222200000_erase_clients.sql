-- Erasing a client: on the salon's request, and by itself a year after the
-- last appointment. The appointments stay, without the name and the contact,
-- so the salon's numbers do not change; everything written about the client
-- goes. Only adds functions, nothing runs until the app calls them.

begin;

-- Clients are told apart by appointments.phone_key, as in list_clients.
create or replace function public.erase_client_rows(
  p_workspace_id uuid,
  p_phone_key text
)
returns void
language plpgsql
set search_path = public
as $$
begin
  delete from public.appointment_reviews r
  using public.appointments a
  where a.workspace_id = p_workspace_id
    and a.phone_key = p_phone_key
    and r.appointment_id = a.id;

  delete from public.salon_events e
  using public.appointments a
  where a.workspace_id = p_workspace_id
    and a.phone_key = p_phone_key
    and e.workspace_id = p_workspace_id
    and e.appointment_id = a.id;

  delete from public.loyalty_redemptions
  where workspace_id = p_workspace_id and phone_key = p_phone_key;

  delete from public.client_notes
  where workspace_id = p_workspace_id and phone_key = p_phone_key;

  -- Last: the empty phone also empties phone_key, which ties it all together.
  update public.appointments
  set client_name = 'Obrisan klijent',
      phone = '',
      email = '',
      note = '',
      manage_token = null,
      client_reschedule_requested = false
  where workspace_id = p_workspace_id and phone_key = p_phone_key;
end;
$$;

-- 'erased', 'missing' when there is no such client, or 'upcoming' when an
-- appointment is still ahead: the salon could not tell whose it is.
create or replace function public.erase_client(
  p_workspace_id uuid,
  p_phone_key text
)
returns text
language plpgsql
set search_path = public
as $$
begin
  if coalesce(p_phone_key, '') = '' or not exists (
    select 1 from public.appointments a
    where a.workspace_id = p_workspace_id and a.phone_key = p_phone_key
  ) then
    return 'missing';
  end if;
  if exists (
    select 1 from public.appointments a
    where a.workspace_id = p_workspace_id
      and a.phone_key = p_phone_key
      and a.status in ('pending', 'confirmed')
      and a.end_time > now()
  ) then
    return 'upcoming';
  end if;
  perform public.erase_client_rows(p_workspace_id, p_phone_key);
  return 'erased';
end;
$$;

-- Nightly, client salons only: the demos hold made-up people. Returns how
-- many clients were erased.
create or replace function public.erase_inactive_clients(
  p_months integer default 12
)
returns integer
language plpgsql
set search_path = public
as $$
declare
  v_cutoff timestamptz;
  v_client record;
  v_erased integer := 0;
begin
  if p_months is null or p_months < 1 then
    raise exception 'p_months must be at least 1';
  end if;
  v_cutoff := now() - make_interval(months => p_months);

  for v_client in
    select a.workspace_id, a.phone_key
    from public.appointments a
    join public.demo_workspaces w on w.id = a.workspace_id and w.kind = 'client'
    where coalesce(a.phone_key, '') <> ''
    group by a.workspace_id, a.phone_key
    having max(a.end_time) < v_cutoff
  loop
    perform public.erase_client_rows(v_client.workspace_id, v_client.phone_key);
    v_erased := v_erased + 1;
  end loop;

  -- Somebody written in without a phone belongs to no client's card, so each
  -- such appointment ages by itself.
  update public.appointments a
  set client_name = 'Obrisan klijent', email = '', note = '', manage_token = null
  from public.demo_workspaces w
  where w.id = a.workspace_id
    and w.kind = 'client'
    and coalesce(a.phone_key, '') = ''
    and a.end_time < v_cutoff
    and (a.client_name <> 'Obrisan klijent' or a.email <> '' or a.note <> '');

  return v_erased;
end;
$$;

revoke all on function public.erase_client_rows(uuid, text) from public, anon, authenticated;
revoke all on function public.erase_client(uuid, text) from public, anon, authenticated;
revoke all on function public.erase_inactive_clients(integer) from public, anon, authenticated;
grant execute on function public.erase_client_rows(uuid, text) to postgres, service_role;
grant execute on function public.erase_client(uuid, text) to postgres, service_role;
grant execute on function public.erase_inactive_clients(integer) to postgres, service_role;

commit;
