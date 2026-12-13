create or replace function public.list_stale_sandbox_ids()
returns table(id uuid)
language sql
stable
security definer
set search_path = public
as $$
  select w.id
  from public.demo_workspaces w
  where w.kind = 'sandbox'
    and w.created_at < now() - interval '24 hours'
  order by w.created_at asc;
$$;

create or replace function public.list_sandbox_ids_over_cap(p_max integer)
returns table(id uuid)
language sql
stable
security definer
set search_path = public
as $$
  select s.id
  from (
    select w.id, row_number() over (order by w.created_at desc) as rn
    from public.demo_workspaces w
    where w.kind = 'sandbox'
  ) s
  where s.rn > greatest(p_max, 0);
$$;

revoke all on function public.list_stale_sandbox_ids() from public;
revoke all on function public.list_stale_sandbox_ids() from anon, authenticated;
grant execute on function public.list_stale_sandbox_ids() to postgres, service_role;

revoke all on function public.list_sandbox_ids_over_cap(integer) from public;
revoke all on function public.list_sandbox_ids_over_cap(integer) from anon, authenticated;
grant execute on function public.list_sandbox_ids_over_cap(integer) to postgres, service_role;
