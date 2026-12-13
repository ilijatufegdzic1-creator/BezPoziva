-- Fixed-window request counters for public server actions (login, booking,
-- contact form, manage links). Only the server (secret key) may touch them.

create table if not exists public.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  count integer not null default 0
);

create index if not exists rate_limits_window_start_idx
  on public.rate_limits (window_start);

alter table public.rate_limits enable row level security;
revoke all on table public.rate_limits from anon, authenticated;

create or replace function public.consume_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
set search_path = public
as $$
declare
  v_count integer;
begin
  insert into public.rate_limits as r (key, window_start, count)
  values (p_key, now(), 1)
  on conflict (key) do update
    set
      window_start = case
        when r.window_start <= now() - make_interval(secs => p_window_seconds)
          then now()
        else r.window_start
      end,
      count = case
        when r.window_start <= now() - make_interval(secs => p_window_seconds)
          then 1
        else r.count + 1
      end
  returning r.count into v_count;

  return v_count <= p_limit;
end;
$$;

revoke all on function public.consume_rate_limit(text, integer, integer) from public;
revoke all on function public.consume_rate_limit(text, integer, integer) from anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to postgres, service_role;
