import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '../config';

// Where the login is kept on this device (Supabase's own default name)
export const AUTH_STORAGE_KEY = `sb-${new URL(SUPABASE_URL).hostname.split('.')[0]}-auth-token`;

// One shared Supabase client for the whole app.
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storageKey: AUTH_STORAGE_KEY,
    persistSession: true,      // stay logged in after refresh
    autoRefreshToken: true,
    detectSessionInUrl: true,  // needed for email confirmation and password-reset links
  },
});

export const PHOTO_BUCKET = 'plant-photos';
