-- Storage objects must be deleted through the Storage API, not SQL.
-- The earlier cleanup function tried a catalog delete and is replaced here.
-- extract-orders and cleanup-order-screenshots remove old files.

create or replace function public.cleanup_old_order_screenshots(p_max_age interval default interval '15 minutes')
returns integer
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Kept so the scheduled job name stays valid. File deletion is done by the
  -- cleanup-order-screenshots edge function through the Storage API.
  return 0;
end;
$$;

revoke all on function public.cleanup_old_order_screenshots(interval) from public, anon, authenticated;
grant execute on function public.cleanup_old_order_screenshots(interval) to service_role;

do $$
begin
  perform cron.unschedule('cleanup-old-order-screenshots');
exception
  when others then
    raise notice 'cron unschedule skipped: %', sqlerrm;
end $$;
