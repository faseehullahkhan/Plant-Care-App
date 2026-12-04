# Peave 🌿

**Every patta matters.** Peave (patta + leaves) is a smart plant care web app.

## What it does (Version 1)

- **Identify with AI**: upload a plant photo and Peave tells you its name, scientific name, condition and full care profile.
- **Care profile**: watering, sunlight, temperature, best spot at home, good neighbour plants, and a short history.
- **Reminders**: water, turn the pot, and repot, with browser notifications while Peave is open.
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

## Known limits (V1)

- Notifications only show while Peave is open in a tab. Real push notifications need a service worker + push service.
- Supabase's built-in email sender allows only a few emails per hour. For a real launch, connect your own email provider (SMTP).
