-- Distributed lock for scheduled jobs on the persistent API server.
-- pg_try_advisory_lock is non-blocking: exactly one caller holds the lock per key.
create or replace function public.rpc_try_job_lock(p_key bigint)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  return pg_try_advisory_lock(p_key);
end;
$$;

create or replace function public.rpc_release_job_lock(p_key bigint)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  return pg_advisory_unlock(p_key);
end;
$$;

-- service-role only; never exposed to anon/authenticated
revoke all on function public.rpc_try_job_lock(bigint) from public, anon, authenticated;
revoke all on function public.rpc_release_job_lock(bigint) from public, anon, authenticated;
grant execute on function public.rpc_try_job_lock(bigint) to service_role;
grant execute on function public.rpc_release_job_lock(bigint) to service_role;
