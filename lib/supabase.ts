import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '../config';

// One shared Supabase client for the whole app.
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,      // stay logged in after refresh
    autoRefreshToken: true,
    detectSessionInUrl: true,  // needed for email confirmation and password-reset links
  },
});

export const PHOTO_BUCKET = 'plant-photos';
