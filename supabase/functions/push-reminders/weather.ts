// Karachi weather from MET Norway (api.met.no): free, no account, open data under CC BY 4.0.
// Their rules: identify the app in User-Agent, cache, don't ask again before "Expires",
// use If-Modified-Since, round coordinates to 4 decimals. We fetch at most once an hour
// (from the hourly reminder job) and keep the result in the public.weather table,
// which the app and the AI function read. Nobody's browser calls MET Norway directly.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import type { DayWeather } from "./weatherRules.ts";

const USER_AGENT = "Peave/1.0 https://faseehullahkhan.github.io/Plant-Care-App/";
const TZ = "Asia/Karachi";

interface WeatherRow {
  city: string;
  lat: number;
  lon: number;
  days: DayWeather[] | null;
  expires_at: string | null;
  last_modified: string | null;
}

// deno-lint-ignore no-explicit-any
type Step = any; // one item of properties.timeseries in MET Norway's "compact" format

const localDate = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
const localHour = (iso: string) =>
  Number(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" }).format(new Date(iso)));

/** Turn the hourly / 6-hourly forecast into one summary per Karachi day. */
export const summarizeDays = (timeseries: Step[]): DayWeather[] => {
  const byDate = new Map<string, { temps: number[]; hums: number[]; rain: number; symbol: string; symbolDist: number }>();
  for (const step of timeseries) {
    const date = localDate(step.time);
    const d = byDate.get(date) ?? { temps: [], hums: [], rain: 0, symbol: "", symbolDist: 99 };
    const details = step.data?.instant?.details ?? {};
    if (typeof details.air_temperature === "number") d.temps.push(details.air_temperature);
    if (typeof details.relative_humidity === "number") d.hums.push(details.relative_humidity);

    // Hourly steps carry next_1_hours; later steps only next_6_hours. Count each period once.
    const next = step.data?.next_1_hours ?? step.data?.next_6_hours;
    if (typeof next?.details?.precipitation_amount === "number") d.rain += next.details.precipitation_amount;

    // The sky around mid-afternoon describes the day best
    const dist = Math.abs(localHour(step.time) - 14);
    if (next?.summary?.symbol_code && dist < d.symbolDist) {
      d.symbol = next.summary.symbol_code;
      d.symbolDist = dist;
    }
    byDate.set(date, d);
  }
  return [...byDate.entries()]
    .filter(([, d]) => d.temps.length > 0)
    .map(([date, d]) => ({
      date,
      maxC: Math.round(Math.max(...d.temps) * 10) / 10,
      minC: Math.round(Math.min(...d.temps) * 10) / 10,
      rainMm: Math.round(d.rain * 10) / 10,
      humidity: d.hums.length ? Math.round(d.hums.reduce((a, b) => a + b, 0) / d.hums.length) : 0,
      symbol: d.symbol,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
};

/**
 * Later in the day the forecast only covers the remaining hours, so today's high would drop.
 * Keep the most extreme values seen for each day so far.
 */
export const mergeDays = (old: DayWeather[], fresh: DayWeather[], today: string): DayWeather[] =>
  fresh
    .filter((d) => d.date >= today)
    .map((d) => {
      const prev = old.find((o) => o.date === d.date);
      if (!prev) return d;
      return {
        ...d,
        maxC: Math.max(prev.maxC, d.maxC),
        minC: Math.min(prev.minC, d.minC),
        rainMm: Math.max(prev.rainMm, d.rainMm),
      };
    })
    .slice(0, 8);

/** Refresh Karachi's forecast if it has expired. Never throws: on any problem the last saved forecast is kept. */
export const refreshWeather = async (admin: SupabaseClient, city = "Karachi"): Promise<DayWeather[]> => {
  const { data, error } = await admin.from("weather").select("city, lat, lon, days, expires_at, last_modified").eq("city", city).maybeSingle();
  if (error || !data) {
    console.warn("Weather row missing", error?.message);
    return [];
  }
  const row = data as WeatherRow;
  const today = localDate(new Date().toISOString());
  const saved = (row.days ?? []).filter((d) => d.date >= today);
  if (row.expires_at && Date.parse(row.expires_at) > Date.now() && saved.length) return saved;

  try {
    const headers: Record<string, string> = { "User-Agent": USER_AGENT, "Accept": "application/json" };
    if (row.last_modified && saved.length) headers["If-Modified-Since"] = row.last_modified;
    const lat = Number(row.lat).toFixed(4);
    const lon = Number(row.lon).toFixed(4);
    const res = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat}&lon=${lon}`, {
      headers,
      signal: AbortSignal.timeout(15_000),
    });
    const expires = res.headers.get("expires");
    const expiresAt = expires ? new Date(expires).toISOString() : new Date(Date.now() + 30 * 60_000).toISOString();

    if (res.status === 304) {
      await admin.from("weather").update({ expires_at: expiresAt }).eq("city", city);
      return saved;
    }
    if (!res.ok) {
      console.warn("MET Norway answered", res.status, (await res.text()).slice(0, 200));
      return saved;
    }
    const json = await res.json();
    const days = mergeDays(saved, summarizeDays(json?.properties?.timeseries ?? []), today);
    await admin.from("weather").update({
      days,
      expires_at: expiresAt,
      last_modified: res.headers.get("last-modified"),
      updated_at: new Date().toISOString(),
    }).eq("city", city);
    return days;
  } catch (err) {
    console.warn("Weather refresh failed", err instanceof Error ? err.message : err);
    return saved;
  }
};
