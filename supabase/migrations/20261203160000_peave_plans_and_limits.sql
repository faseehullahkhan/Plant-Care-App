-- Peave plans: Free / Plus / Pro, plant limits, monthly AI scans, and a waitlist for paid plans.
-- Prices and limits live in the "plans" table, so you can change them in the Supabase Table Editor without touching code.

create table public.plans (
  id text primary key,
  name text not null,
  price_pkr integer not null default 0,
  yearly_price_pkr integer,
  plant_limit integer,            -- null = unlimited
  monthly_scans integer not null, -- AI identify / care / health requests per month
  features text[] not null default '{}',
  sort_order integer not null default 0
);

insert into public.plans (id, name, price_pkr, yearly_price_pkr, plant_limit, monthly_scans, features, sort_order) values
  ('free', 'Free', 0, null, 3, 10, array['Up to 3 plants', '10 AI scans a month', 'Watering, turning and repotting reminders', 'Nurseries near you'], 1),
  ('plus', 'Plus', 149, 1490, 15, 60, array['Up to 15 plants', '60 AI scans a month', 'AI health checks', 'Everything in Free'], 2),
  ('pro',  'Pro',  349, 3490, null, 200, array['Unlimited plants', '200 AI scans a month', 'First access to new features', 'Everything in Plus'], 3);

alter table public.plans enable row level security;
create policy "Plans are public" on public.plans for select to anon, authenticated using (true);

-- Each user's plan. Users can NOT change it themselves (only the server/admin can, e.g. after a payment).
alter table public.profiles add column plan text not null default 'free' references public.plans(id);
revoke update on public.profiles from authenticated, anon;
grant update (name, avatar_path) on public.profiles to authenticated;

-- Stop adding plants beyond the plan's limit (enforced in the database, so it can't be bypassed)
create or replace function public.enforce_plant_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_limit integer;
  v_plan_name text;
  v_count integer;
begin
  select pl.plant_limit, pl.name into v_limit, v_plan_name
  from public.profiles p join public.plans pl on pl.id = p.plan
  where p.id = new.user_id;

  if v_limit is null then
    return new; -- unlimited
  end if;

  select count(*) into v_count from public.plants where user_id = new.user_id;
  if v_count >= v_limit then
    raise exception 'Your % plan allows % plants. Upgrade to add more.', v_plan_name, v_limit
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger plants_enforce_limit before insert on public.plants
for each row execute function public.enforce_plant_limit();
revoke execute on function public.enforce_plant_limit() from public, anon, authenticated;

-- AI usage now has a "kind": 'scan' (identify, care, health) counts per month; 'browse' (Explore) has a daily cap
alter table public.ai_usage add column kind text not null default 'scan' check (kind in ('scan', 'browse'));
alter table public.ai_usage drop constraint ai_usage_pkey;
alter table public.ai_usage add primary key (user_id, day, kind);

-- Users may read their own usage (to show "7 of 10 scans used")
create policy "Own AI usage: read" on public.ai_usage for select to authenticated using ((select auth.uid()) = user_id);

drop function public.increment_ai_usage(uuid);
create or replace function public.increment_ai_usage(p_user uuid, p_kind text)
returns table (today_count integer, month_count integer)
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.ai_usage (user_id, day, kind, count) values (p_user, current_date, p_kind, 1)
  on conflict (user_id, day, kind) do update set count = public.ai_usage.count + 1;

  return query
  select
    coalesce(sum(u.count) filter (where u.day = current_date), 0)::integer,
    coalesce(sum(u.count), 0)::integer
  from public.ai_usage u
  where u.user_id = p_user and u.kind = p_kind and u.day >= date_trunc('month', current_date)::date;
end;
$$;
revoke execute on function public.increment_ai_usage(uuid, text) from public, anon, authenticated;
grant execute on function public.increment_ai_usage(uuid, text) to service_role;

-- Waitlist for paid plans (shows real demand before payments are switched on)
create table public.waitlist (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  plan_id text not null references public.plans(id),
  created_at timestamptz not null default now()
);
alter table public.waitlist enable row level security;
create policy "Own waitlist: read" on public.waitlist for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own waitlist: join" on public.waitlist for insert to authenticated with check ((select auth.uid()) = user_id and plan_id <> 'free');
create policy "Own waitlist: change" on public.waitlist for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id and plan_id <> 'free');
create policy "Own waitlist: leave" on public.waitlist for delete to authenticated using ((select auth.uid()) = user_id);

-- Indexes suggested by the Supabase performance advisor
create index profiles_plan_idx on public.profiles(plan);
create index waitlist_plan_id_idx on public.waitlist(plan_id);
