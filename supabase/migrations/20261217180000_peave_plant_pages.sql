-- Plant pages in Explore: a saved page per plant, shared by all users.
-- Filled by the "plant-page" Edge Function:
--   guide = AI-written Karachi care guide (Gemini), refreshed every 30 days
--   wiki  = Wikipedia summary (CC BY-SA, credited in the app), refreshed every 30 days
--   news  = latest headlines from the GDELT Project (free, credited), refreshed every 6 hours
-- Users only read through the function; nobody writes from the browser.

create table public.plant_pages (
  slug text primary key,             -- lower-case plant name, e.g. "money plant"
  name text not null,                -- name as first requested, e.g. "Money Plant"
  guide jsonb,
  guide_updated_at timestamptz,
  wiki jsonb,
  wiki_updated_at timestamptz,
  news jsonb,
  news_updated_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.plant_pages enable row level security;
create policy "Anyone logged in can read plant pages" on public.plant_pages for select to authenticated using (true);
revoke insert, update, delete, truncate on public.plant_pages from anon, authenticated;
