/// <reference types="vite/client" />
// One place for app-wide settings.
// Change the name or the AI model here and the whole app follows.

export const APP_NAME = 'Peave';
export const APP_TAGLINE = 'Every patta matters.';

// Where the app lives (e.g. http://localhost:3000/ or https://faseehullahkhan.github.io/Plant-Care-App/).
// Sign-up and password-reset emails send people back here.
export const APP_URL = window.location.origin + import.meta.env.BASE_URL;

// The AI model is set on the server (supabase/functions/ai/index.ts, or the AI_MODEL secret).

// How far to look for plant nurseries (in metres).
export const NURSERY_SEARCH_RADIUS_M = 10000;

// Supabase (free backend: database, sign-in, photo storage, AI function).
// The publishable key is meant to be public: it's safe in the browser because
// Row Level Security in the database only lets each user see their own data.
export const SUPABASE_URL = 'https://wpzfzhlnejujdcelsuvi.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_48BS3Em1TcXT39AlMmlNPQ_UZ1mTY2W';
