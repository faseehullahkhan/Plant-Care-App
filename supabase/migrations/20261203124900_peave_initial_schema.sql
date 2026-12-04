-- Peave database (applied to the Supabase project "peave", ref wpzfzhlnejujdcelsuvi). Kept here for reference and version control.

-- Profiles: one row per user (name + avatar), created automatically on sign-up
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  avatar_path text,
  created_at timestamptz not null default now()
);

-- Plants: each row belongs to one user
create table public.plants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  nickname text,
  scientific_name text,
  condition text,
  watering_frequency integer not null check (watering_frequency > 0),
  sunlight text not null default '',
  temperature text not null default '',
  placement text,
  companion_plants text[] not null default '{}',
  history text,
  rotate_every_days integer,
  repot_every_months integer,
  photo_path text,
  notes text not null default '',
  last_watered timestamptz not null,
  last_rotated timestamptz,
  last_repotted timestamptz,
  watering_history timestamptz[] not null default '{}',
  growth_history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index plants_user_id_idx on public.plants(user_id);

-- Daily AI usage per user (protects the free Gemini quota from abuse)
create table public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default current_date,
  count integer not null default 0,
  primary key (user_id, day)
);

-- Row Level Security: users can only touch their own rows
alter table public.profiles enable row level security;
alter table public.plants enable row level security;
alter table public.ai_usage enable row level security;

create policy "Own profile: read" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "Own profile: update" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Own plants: read" on public.plants for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own plants: add" on public.plants for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own plants: update" on public.plants for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Own plants: delete" on public.plants for delete to authenticated using ((select auth.uid()) = user_id);
-- ai_usage: no client policies; only the server function (service role) writes it

-- Keep updated_at fresh
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger plants_set_updated_at before update on public.plants
for each row execute function public.set_updated_at();

-- Create a profile row automatically when someone signs up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', ''));
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Atomically count one AI call and return the new total (used by the edge function only)
create or replace function public.increment_ai_usage(p_user uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare new_count integer;
begin
  insert into public.ai_usage (user_id, day, count) values (p_user, current_date, 1)
  on conflict (user_id, day) do update set count = public.ai_usage.count + 1
  returning count into new_count;
  return new_count;
end;
$$;
revoke execute on function public.increment_ai_usage(uuid) from public, anon, authenticated;
grant execute on function public.increment_ai_usage(uuid) to service_role;

-- Private photo storage: each user can only use their own folder (<user id>/...)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('plant-photos', 'plant-photos', false, 5242880, array['image/jpeg','image/png','image/webp']);

create policy "Own photos: read" on storage.objects for select to authenticated
  using (bucket_id = 'plant-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Own photos: upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'plant-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Own photos: update" on storage.objects for update to authenticated
  using (bucket_id = 'plant-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Own photos: delete" on storage.objects for delete to authenticated
  using (bucket_id = 'plant-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
