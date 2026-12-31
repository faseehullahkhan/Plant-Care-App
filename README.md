# Peave 🌿

**Every patta matters.** Peave (patta + leaves) is a smart plant care web app.

## What it does (Version 1)

- **Identify with AI**: upload a plant photo and Peave tells you its name, scientific name, condition and full care profile.
- **Care profile**: watering, sunlight, temperature, best spot at home, good neighbour plants, and a short history.
- **Reminders**: water, turn the pot, and repot. One push notification a day at the time you choose, even when Peave is closed.
- **Installable app**: add Peave to your phone's home screen (Android: Install button; iPhone: Share → Add to Home Screen). Opens full screen and works offline.
- **Nurseries near you**: find plant nurseries, garden centres and florists around you, with directions.
- **Explore**: browse and search plants, with free photos from Wikipedia.
- Health check from a photo, growth log, watering history, and dark mode.

## Free services used

| Feature | Service | Cost |
| --- | --- | --- |
| Accounts, database, photo storage | Supabase, free plan | Free |
| AI (identify, care, health check, explore) | Google Gemini API, free tier, called from a Supabase Edge Function | Free (with daily limits) |
| Plant photos in Explore | Wikipedia REST API | Free, no key |
| Nearby nurseries | OpenStreetMap Overpass API | Free, no key |
| Directions | Google Maps link | Free, no key |

## Run locally

**Prerequisites:** Node.js 18+

1. Install dependencies: `npm install`
2. Run: `npm run dev`, then open http://localhost:3000

The Supabase URL and publishable key are in `config.ts`. The publishable key is meant to be public;
Row Level Security keeps every user's data private.

## Backend (Supabase project "peave")

- `supabase/migrations/`: the database tables, security rules and photo bucket
- `supabase/functions/ai/`: the AI server function. The Gemini key is stored as the secret
  `GEMINI_API_KEY` in Supabase (Dashboard → Edge Functions → Secrets), never in the browser.
- Plans (Free / Plus / Pro): prices, plant limits and monthly AI scans live in the `plans` table.
  Change them in Supabase → Table Editor → plans. No code change needed.
- Plant limits are enforced by the database; AI scan limits by the AI function. Users can't change their own plan.
- Paid plans show a waitlist for now (table `waitlist`). To move someone to a paid plan by hand,
  change their `plan` in the `profiles` table. Payments (JazzCash / Easypaisa / cards) come later.

## Settings

App name, tagline, Supabase settings and nursery search radius are in `config.ts`. The AI model is set in the AI function.

## Karachi-smart care

- **Weather**: Karachi's forecast comes from [MET Norway](https://api.met.no) (free, no account, CC BY 4.0, credited in the app).
  The hourly reminder job (`supabase/functions/push-reminders/weather.ts`) refreshes it at most once an hour into the
  `weather` table; the app and the AI only read that table.
- **Rules** (`supabase/functions/push-reminders/weatherRules.ts`, shared by the app and the server):
  hot day (35°C+) → outdoor pots due tomorrow are watered today; heatwave (40°C+) → alert + evening watering;
  rain (2 mm+) → rooftop and sunny-balcony pots can skip watering.
- **Where a plant lives** (`plants.spot`): indoors, balcony shade, balcony sun or rooftop; set when adding a plant or in its details.
- **AI**: every prompt in `supabase/functions/ai` includes Karachi's conditions (heat, dust, salty/tanker water,
  humidity), the season, today's forecast and the plant's spot.

## Push notifications

- `public/sw.js` (service worker) shows the notifications; `public/manifest.webmanifest` makes Peave installable.
- `supabase/functions/push-reminders/` sends them. A database job (pg_cron) calls it every hour at :05, and each
  user gets at most one reminder a day, at their chosen hour (Settings → Plant reminders) in their own time zone.
- Keys: the public key is `VAPID_PUBLIC_KEY` in `config.ts`. The private key and the job's secret are in
  Supabase Vault (`push_vapid_private_key`, `push_cron_secret`), never in the code.
- iPhone/iPad: notifications only work after "Add to Home Screen" (iOS 16.4 or newer). The app shows the steps.

## Offline use

- "My plants" (with photos), the plan and the last forecast are saved on the device, so Peave opens without internet.
- Offline, people can still mark plants as watered/turned/repotted and edit notes, nicknames, spots and growth.
  Changes wait on the device (`services/offlineStore.ts`) and are sent when the internet is back. If the same plant was
  watered on another phone meanwhile, both records are kept.
- Adding or deleting plants, AI, Explore and Nurseries need internet.
- Logging out removes the saved data from the device.
- Tailwind is built into the app (`tailwind.config.js`, `index.css`), not loaded from a CDN.

## Privacy, account deletion and health check limit

- `public/privacy.html` and `public/delete-account.html` are public pages (Google Play asks for both links).
  Update them whenever Peave starts saving or sharing something new.
- Settings -> Privacy and your data -> Delete my account calls `supabase/functions/delete-account/`: it checks the
  password, removes the user's photos, then the account. The database removes everything else with it.
- `plans.monthly_health_checks` limits AI health checks per month (Free: 3; empty = no separate limit).
  Each health check also uses one AI scan. Change it in the Table Editor.

## Speed, security and sound

- The garden loads first; other pages are separate files fetched right after (`pages` in `App.tsx`).
- `public/sw.js` opens the saved app at once and looks for a new version in the background. When one is ready,
  the app shows "A new version is ready" with a Refresh button. The file list comes from `precache.json` (made by `vite.config.ts`).
- Photos are made smaller on the phone before upload (`utils/photo.ts`), which also removes the location stored in them.
- Security policy (`contentSecurityPolicy` in `vite.config.ts`): Peave can only talk to the services listed there.
  **Add a service there when you start using a new one** (for example JazzCash), or the browser will block it.
- Fonts are part of the app (`fonts.css`). The popular plants in Explore are in `services/popularPlants.ts`.
- Background music is made by the phone itself (`utils/ambientMusic.ts`), so there is no music file or licence.

## Payments (JazzCash, no payment company)

- Customers pay the owner's JazzCash Till ID (or number) and enter the transaction ID in Plans. The owner checks it in
  the JazzCash app and approves it in Peave (profile picture -> Payments). The plan starts at once and ends on its date;
  nothing is charged automatically. Two days after the end date the account goes back to Free, and plants are kept.
- Rules are in `supabase/migrations/20270101120000_peave_payments.sql`; notifications in `supabase/functions/payment-notices/`
  (new payment -> owner, approved/rejected -> customer, reminders 3 days, 1 day and 0 days before the end).
- To become the owner, run once in the Supabase SQL Editor:
  `insert into public.admins (user_id) select id from auth.users where email = 'YOUR EMAIL';`
- The Till ID is entered in the app's Payments page. Payments stay closed (waitlist) until then.

## Hosting

GitHub Pages does not allow running an online business, so use Cloudflare Pages (free) once payments are open.
Build command `npm run build`, output folder `dist`. The build notices Cloudflare by itself (`CF_PAGES`) and uses `/` as the address.
After moving, add the new address in Supabase -> Authentication -> URL Configuration.

## Known limits (V1)

- Supabase's built-in email sender allows only a few emails per hour. For a real launch, connect your own email provider (SMTP).
