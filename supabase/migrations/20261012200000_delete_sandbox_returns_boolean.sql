drop function if exists public.delete_sandbox_workspace(uuid);

create function public.delete_sandbox_workspace(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.demo_workspaces
  where id = p_id
    and kind = 'sandbox';
  return true;
end;
$$;

revoke all on function public.delete_sandbox_workspace(uuid) from public;
revoke all on function public.delete_sandbox_workspace(uuid) from anon, authenticated;
grant execute on function public.delete_sandbox_workspace(uuid) to postgres, service_role;
