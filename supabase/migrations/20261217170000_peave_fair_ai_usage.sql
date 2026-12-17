-- Fairer AI usage counting.
-- Before: every AI request was counted first and checked after, so refused requests (over the limit)
-- and failed ones (AI busy) still used up the user's scans.
-- Now: use_ai_quota() checks the limit first and only counts allowed requests, and
-- refund_ai_usage() gives one back when the AI call fails. Both are server-only (service role).

create or replace function public.use_ai_quota(
  p_user uuid, p_kind text, p_daily_limit integer default null, p_monthly_limit integer default null
) returns table (allowed boolean, today_count integer, month_count integer)
language plpgsql security definer set search_path = '' as $$
declare
  v_today integer;
  v_month integer;
begin
  -- One request at a time per user and kind, so two quick taps can't both slip under the limit
  perform pg_advisory_xact_lock(hashtext(p_user::text || ':' || p_kind));

  select coalesce(sum(u.count) filter (where u.day = current_date), 0)::integer,
         coalesce(sum(u.count), 0)::integer
    into v_today, v_month
  from public.ai_usage u
  where u.user_id = p_user and u.kind = p_kind and u.day >= date_trunc('month', current_date)::date;

  if (p_daily_limit is not null and v_today >= p_daily_limit)
     or (p_monthly_limit is not null and v_month >= p_monthly_limit) then
    return query select false, v_today, v_month;
    return;
  end if;

  insert into public.ai_usage (user_id, day, kind, count) values (p_user, current_date, p_kind, 1)
  on conflict (user_id, day, kind) do update set count = public.ai_usage.count + 1;

  return query select true, v_today + 1, v_month + 1;
end;
$$;

create or replace function public.refund_ai_usage(p_user uuid, p_kind text)
returns void
language sql security definer set search_path = '' as $$
  update public.ai_usage set count = count - 1
  where user_id = p_user and kind = p_kind and day = current_date and count > 0;
$$;

revoke execute on function public.use_ai_quota(uuid, text, integer, integer) from public, anon, authenticated;
revoke execute on function public.refund_ai_usage(uuid, text) from public, anon, authenticated;
grant execute on function public.use_ai_quota(uuid, text, integer, integer) to service_role;
grant execute on function public.refund_ai_usage(uuid, text) to service_role;
