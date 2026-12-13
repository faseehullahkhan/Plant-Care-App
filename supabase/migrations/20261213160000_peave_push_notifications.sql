-- Peave push notifications: daily plant reminders sent to phones/computers even when Peave is closed.
-- Applied to the Supabase project "peave". Kept here for reference and version control.
--
-- How it works:
--  - Each device that turns on reminders saves its browser "push subscription" in push_subscriptions.
--  - Every hour, pg_cron calls the Edge Function "push-reminders" (supabase/functions/push-reminders).
--    It reminds each user once a day, at their chosen hour in their own time zone.
--  - The VAPID private key and the cron secret live in Supabase Vault (encrypted). They are NOT in this file;
--    they were added once with vault.create_secret(...) under the names 'push_vapid_private_key' and
--    'push_cron_secret' (and the function URL as 'push_reminders_url').

-- 1. Reminder settings on each profile
alter table public.profiles
  add column reminder_hour smallint not null default 9 check (reminder_hour between 0 and 23),
  add column timezone text not null default 'Asia/Karachi',
  add column last_reminder_on date;  -- set by the server; at most one reminder a day

grant update (reminder_hour) on public.profiles to authenticated;  -- users may change their own reminder time

-- 2. One row per device that has reminders turned on
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  -- Only the real browser push services (Google, Mozilla, Apple, Microsoft) are accepted
  endpoint text not null unique check (
    length(endpoint) < 1024 and
    endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/'
  ),
  p256dh text not null check (length(p256dh) between 80 and 100),
  auth text not null check (length(auth) between 16 and 40),
  user_agent text check (length(user_agent) <= 300),
  created_at timestamptz not null default now(),
  last_success_at timestamptz
);
create index push_subscriptions_user_id_idx on public.push_subscriptions(user_id);

alter table public.push_subscriptions enable row level security;
create policy "Own push devices: read" on public.push_subscriptions for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Own push devices: remove" on public.push_subscriptions for delete to authenticated
  using ((select auth.uid()) = user_id);
-- Adding/updating goes through save_push_subscription() below

-- 3. Save this device for the logged-in user (and remember their time zone)
create or replace function public.save_push_subscription(
  p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default null, p_timezone text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Please log in again.' using errcode = '28000';
  end if;

  -- One device belongs to whoever is logged in on it now
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (v_user, p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
        user_agent = excluded.user_agent, created_at = now();

  if p_timezone is not null and exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone) then
    update public.profiles set timezone = p_timezone where id = v_user;
  end if;

  -- Keep at most 10 devices per person (oldest removed first)
  delete from public.push_subscriptions
  where id in (
    select id from public.push_subscriptions where user_id = v_user order by created_at desc offset 10
  );
end;
$$;
revoke execute on function public.save_push_subscription(text, text, text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text, text) to authenticated;

-- 4. Keys for the Edge Function, read from Vault. Only the server (service role) can call this.
create or replace function public.get_push_config()
returns jsonb
language sql security definer set search_path = '' as $$
  select jsonb_build_object(
    'vapid_private_key', (select decrypted_secret from vault.decrypted_secrets where name = 'push_vapid_private_key'),
    'cron_secret', (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_secret')
  );
$$;
revoke execute on function public.get_push_config() from public, anon, authenticated;
grant execute on function public.get_push_config() to service_role;

-- 5. Run the reminder function every hour (at 5 past)
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'peave-push-reminders',
  '5 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'push_reminders_url'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_secret')
    ),
    body := '{"action":"daily"}'::jsonb,
    timeout_milliseconds := 60000
  );
  $$
);
