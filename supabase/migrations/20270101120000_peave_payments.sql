-- Peave payments: people pay by JazzCash / Raast themselves and enter the transaction ID;
-- the owner checks it in the JazzCash app and approves it in Peave. No payment company, no fee to Peave.
--
-- Safety rules, all enforced here in the database:
--  - Users can't change their own plan, amount or payment status; everything goes through the functions below
--  - The price always comes from the plans table, never from the phone
--  - One transaction ID can be used once
--  - Only people in the "admins" table can see or decide payments

-- 1. When a paid plan ends (empty = no end date, e.g. Free or a plan given by hand)
alter table public.profiles add column plan_expires_at timestamptz;

-- 2. Who runs Peave. Add yourself once in the SQL Editor:
--    insert into public.admins (user_id) select id from auth.users where email = 'you@example.com';
create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.admins enable row level security;  -- no policies: not visible to the app at all
revoke all on public.admins from anon, authenticated;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- 3. Where people send the money (one row; the owner fills it in inside Peave)
create table public.payment_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  account_kind text not null default 'till' check (account_kind in ('till', 'mobile')),
  account_number text not null default '' check (length(account_number) <= 30),
  account_title text not null default '' check (length(account_title) <= 60),
  updated_at timestamptz not null default now()
);
insert into public.payment_settings default values;
alter table public.payment_settings enable row level security;
revoke all on public.payment_settings from anon, authenticated;

-- 4. Payments. The record stays for your accounts if someone deletes their account, without their identity.
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  plan_id text not null references public.plans(id),
  period text not null check (period in ('month', 'year')),
  amount_pkr integer not null check (amount_pkr > 0),
  transaction_id text not null check (transaction_id ~ '^[A-Z0-9]{6,40}$'),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  note text check (length(note) <= 200),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  plan_until timestamptz
);
create unique index payments_transaction_once on public.payments (transaction_id) where status <> 'rejected';
create unique index payments_one_pending on public.payments (user_id) where status = 'pending';
create index payments_user_idx on public.payments (user_id, created_at desc);
create index payments_plan_idx on public.payments (plan_id);
alter table public.payments enable row level security;
revoke all on public.payments from anon, authenticated;

-- 5. Everything the app needs to show, in one call
create or replace function public.payment_overview()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'enabled', s.enabled and s.account_number <> '',
    'account_kind', s.account_kind,
    'account_number', s.account_number,
    'account_title', s.account_title,
    'expires_at', (select plan_expires_at from public.profiles where id = auth.uid()),
    'latest', (select jsonb_build_object('id', p.id, 'plan_id', p.plan_id, 'period', p.period, 'amount_pkr', p.amount_pkr,
                 'transaction_id', p.transaction_id, 'status', p.status, 'note', p.note, 'created_at', p.created_at)
               from public.payments p where p.user_id = auth.uid() order by p.created_at desc limit 1),
    'is_admin', public.is_admin(),
    'waiting', case when public.is_admin() then (select count(*) from public.payments where status = 'pending') else 0 end
  )
  from public.payment_settings s;
$$;
revoke execute on function public.payment_overview() from public, anon;
grant execute on function public.payment_overview() to authenticated;

-- 6. A user says "I paid"
create or replace function public.submit_payment(p_plan text, p_period text, p_transaction_id text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_tid text := upper(regexp_replace(coalesce(p_transaction_id, ''), '[^A-Za-z0-9]', '', 'g'));
  v_amount integer;
  v_id uuid;
begin
  if v_user is null then raise exception 'Please log in again.' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.payment_settings where enabled and account_number <> '') then
    raise exception 'Payments are not open right now.' using errcode = 'P0001';
  end if;
  if v_tid !~ '^[A-Z0-9]{6,40}$' then
    raise exception 'Please check the transaction ID. It is in the SMS or receipt you got after paying.' using errcode = 'P0001';
  end if;
  select case p_period when 'month' then price_pkr when 'year' then yearly_price_pkr end into v_amount
  from public.plans where id = p_plan;
  if coalesce(v_amount, 0) <= 0 then raise exception 'Please choose a plan.' using errcode = 'P0001'; end if;

  -- Stops people from trying many made-up IDs
  if (select count(*) from public.payments where user_id = v_user and created_at > now() - interval '1 day') >= 5 then
    raise exception 'Too many tries today. Please email us and we will help.' using errcode = 'P0001';
  end if;

  begin
    insert into public.payments (user_id, plan_id, period, amount_pkr, transaction_id)
    values (v_user, p_plan, p_period, v_amount, v_tid) returning id into v_id;
  exception when unique_violation then
    if exists (select 1 from public.payments where user_id = v_user and status = 'pending') then
      raise exception 'We are already checking a payment from you.' using errcode = 'P0001';
    end if;
    raise exception 'This transaction ID was already used.' using errcode = 'P0001';
  end;
  delete from public.waitlist where user_id = v_user;
  return v_id;
end;
$$;
revoke execute on function public.submit_payment(text, text, text) from public, anon;
grant execute on function public.submit_payment(text, text, text) to authenticated;

-- 7. The owner's page
create or replace function public.admin_payments()
returns table (id uuid, name text, email text, plan_id text, period text, amount_pkr integer, transaction_id text,
               status text, note text, created_at timestamptz, decided_at timestamptz, plan_until timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed.' using errcode = '42501'; end if;
  return query
    select p.id, pr.name, u.email::text, p.plan_id, p.period, p.amount_pkr, p.transaction_id,
           p.status, p.note, p.created_at, p.decided_at, p.plan_until
    from public.payments p
    left join auth.users u on u.id = p.user_id
    left join public.profiles pr on pr.id = p.user_id
    order by (p.status = 'pending') desc, p.created_at desc
    limit 200;
end;
$$;

create or replace function public.admin_save_payment_settings(p_enabled boolean, p_kind text, p_number text, p_title text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed.' using errcode = '42501'; end if;
  if p_enabled and (trim(coalesce(p_number, '')) = '' or trim(coalesce(p_title, '')) = '') then
    raise exception 'Enter the number and the account name first.' using errcode = 'P0001';
  end if;
  update public.payment_settings
  set enabled = p_enabled, account_kind = p_kind, account_number = trim(p_number), account_title = trim(p_title), updated_at = now()
  where id;  -- Supabase refuses updates without a "where"
end;
$$;

-- Approve or reject. Approving starts (or extends) the plan straight away.
create or replace function public.admin_decide_payment(p_id uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_pay public.payments;
  v_profile public.profiles;
  v_old_price integer;
  v_new_price integer;
  v_start timestamptz := now();
  v_until timestamptz;
begin
  if not public.is_admin() then raise exception 'Not allowed.' using errcode = '42501'; end if;
  select * into v_pay from public.payments where id = p_id for update;
  if not found or v_pay.status <> 'pending' then
    raise exception 'This payment was already handled.' using errcode = 'P0001';
  end if;

  if not p_approve then
    update public.payments set status = 'rejected', decided_at = now(), note = nullif(trim(p_note), '') where id = p_id;
    return;
  end if;

  if v_pay.user_id is null then
    raise exception 'This person deleted their account, so the plan cannot be turned on.' using errcode = 'P0001';
  end if;
  select * into v_profile from public.profiles where id = v_pay.user_id for update;

  -- Days already paid for are never lost: same plan = added on top; other plan = turned into days of equal value
  if v_profile.plan_expires_at > now() then
    if v_profile.plan = v_pay.plan_id then
      v_start := v_profile.plan_expires_at;
    else
      select price_pkr into v_old_price from public.plans where id = v_profile.plan;
      select price_pkr into v_new_price from public.plans where id = v_pay.plan_id;
      v_start := now() + (v_profile.plan_expires_at - now()) * (v_old_price::numeric / greatest(v_new_price, 1))::double precision;
    end if;
  end if;
  v_until := v_start + case v_pay.period when 'year' then interval '1 year' else interval '1 month' end;

  update public.profiles set plan = v_pay.plan_id, plan_expires_at = v_until where id = v_pay.user_id;
  update public.payments set status = 'approved', decided_at = now(), plan_until = v_until where id = p_id;
end;
$$;

revoke execute on function public.admin_payments() from public, anon;
revoke execute on function public.admin_save_payment_settings(boolean, text, text, text) from public, anon;
revoke execute on function public.admin_decide_payment(uuid, boolean, text) from public, anon;
grant execute on function public.admin_payments() to authenticated;             -- each checks is_admin() itself
grant execute on function public.admin_save_payment_settings(boolean, text, text, text) to authenticated;
grant execute on function public.admin_decide_payment(uuid, boolean, text) to authenticated;

-- 8. Plans that ended go back to Free (2 days later, so a late renewal isn't punished). Plants are kept.
create or replace function public.end_expired_plans()
returns integer language sql security definer set search_path = '' as $$
  with ended as (
    update public.profiles p set plan = 'free', plan_expires_at = null
    where p.plan <> 'free' and p.plan_expires_at < now() - interval '2 days'
      and not exists (select 1 from public.payments x where x.user_id = p.id and x.status = 'pending')
    returning 1
  ) select count(*)::integer from ended;
$$;
revoke execute on function public.end_expired_plans() from public, anon, authenticated;

select cron.schedule('peave-end-expired-plans', '20 * * * *', $$select public.end_expired_plans()$$);

-- 9. Renewal reminders once a day at 10 AM in Karachi (supabase/functions/payment-notices)
select cron.schedule(
  'peave-renewal-reminders',
  '0 5 * * *',
  $$
  select net.http_post(
    url := (select replace(decrypted_secret, 'push-reminders', 'payment-notices') from vault.decrypted_secrets where name = 'push_reminders_url'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'push_cron_secret')
    ),
    body := '{"action":"renewals"}'::jsonb,
    timeout_milliseconds := 60000
  );
  $$
);
