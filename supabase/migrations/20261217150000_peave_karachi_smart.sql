-- Peave "Karachi-smart" care: where each plant lives, and a cached Karachi weather forecast.
-- Applied to the Supabase project "peave". Kept here for reference and version control.
--
-- Weather comes from MET Norway (api.met.no): free, no account, open data under CC BY 4.0
-- (credit shown in the app). The push-reminders function refreshes it at most once an hour and
-- stores a short per-day summary here; the app and the AI function only read this table.

-- 1. Where a plant lives (optional; used for heat and rain advice and in AI prompts)
alter table public.plants
  add column spot text check (spot in ('indoor', 'balcony_shade', 'balcony_sun', 'rooftop'));

-- 2. Cached forecast, one row per city (Karachi for now)
create table public.weather (
  city text primary key,
  lat numeric(7, 4) not null,
  lon numeric(7, 4) not null,
  days jsonb,                 -- [{date, maxC, minC, rainMm, humidity, symbol}], Karachi local dates
  expires_at timestamptz,     -- MET Norway's "Expires": don't ask again before this
  last_modified text,         -- MET Norway's "Last-Modified", sent back as If-Modified-Since
  updated_at timestamptz
);

alter table public.weather enable row level security;
create policy "Anyone logged in can read the weather" on public.weather for select to authenticated using (true);
revoke insert, update, delete, truncate on public.weather from anon, authenticated;  -- only the server writes

insert into public.weather (city, lat, lon) values ('Karachi', 24.8607, 67.0011);
