-- Return the successful-read count from record_grok_success so the photo
-- note can show today's uploads out of the daily limit.
-- Redeploy extract-orders after this SQL.

drop function if exists public.record_grok_success(uuid, text);

create function public.record_grok_success(p_user_id uuid, p_kind text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date := public.grok_usage_day();
  v_kind text := lower(coalesce(p_kind, 'chat'));
  n integer;
begin
  if p_user_id is null then
    raise exception 'missing_user';
  end if;
  if v_kind not in ('chat', 'photo') then
    v_kind := 'chat';
  end if;

  insert into public.grok_usage as g (user_id, day, calls, photo_uploads, failures)
  values (
    p_user_id,
    v_day,
    case when v_kind = 'photo' then 0 else 1 end,
    case when v_kind = 'photo' then 1 else 0 end,
    0
  )
  on conflict (user_id, day)
  do update set
    calls = case
      when v_kind = 'photo' then g.calls
      when coalesce(g.failures, 0) >= 3 then g.calls
      when coalesce(g.calls, 0) < 15 then coalesce(g.calls, 0) + 1
      else g.calls
    end,
    photo_uploads = case
      when v_kind <> 'photo' then g.photo_uploads
      when coalesce(g.failures, 0) >= 3 then g.photo_uploads
      when coalesce(g.photo_uploads, 0) < 10 then coalesce(g.photo_uploads, 0) + 1
      else g.photo_uploads
    end
  returning case when v_kind = 'photo' then photo_uploads else calls end into n;

  return n;
end;
$$;

revoke all on function public.record_grok_success(uuid, text) from public, anon, authenticated;
grant execute on function public.record_grok_success(uuid, text) to service_role;
