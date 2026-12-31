// Karachi weather for the dashboard. The Peave server fetches it from MET Norway about once an
// hour and keeps it in the "weather" table (see supabase/functions/push-reminders/weather.ts),
// so the app never calls a weather service directly and it costs nothing.
import { supabase } from '../lib/supabase';
import { readJson, writeJson } from './offlineStore';
import type { DayWeather } from '../supabase/functions/push-reminders/weatherRules';

export type { DayWeather };

/** Karachi's local date (YYYY-MM-DD), whatever the phone's time zone. */
export const karachiDate = (d = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

export const loadKarachiWeather = async (): Promise<{ days: DayWeather[]; updatedAt: string | null }> => {
  const { data, error } = await supabase.from('weather').select('days, updated_at').eq('city', 'Karachi').maybeSingle();
  // Offline: the last saved forecast still covers today if it was loaded in the past few days
  if (error || !data) return readJson<{ days: DayWeather[]; updatedAt: string | null }>('peave_weather') ?? { days: [], updatedAt: null };
  const weather = { days: (data.days as DayWeather[] | null) ?? [], updatedAt: data.updated_at as string | null };
  writeJson('peave_weather', weather);
  return weather;
};
