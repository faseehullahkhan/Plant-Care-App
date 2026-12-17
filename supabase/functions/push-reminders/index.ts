// Peave push reminders: sends plant-care notifications to phones and computers, even when Peave is closed.
//
// Two ways this function is called:
//  1. Every hour by a scheduled job in the database (pg_cron), with the secret header "x-cron-secret".
//     For each user whose local time has reached their reminder hour (default 9 AM) and who hasn't been
//     reminded today, it works out which plants need watering / turning / repotting and sends ONE summary
//     notification to each of their devices.
//     It also refreshes Karachi's weather (MET Norway) and adjusts the advice: water a day early on hot
//     days, skip exposed pots when it rains, and send a heatwave alert for outdoor plants.
//  2. By a logged-in user from Settings ("Send a test notification"), with their normal login token.
//
// Keys: the VAPID private key and the cron secret are kept in Supabase Vault (encrypted in the database)
// and read through public.get_push_config(), which only the server (service role) may call.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2";
import { sendPush, VapidKeys } from "./webpush.ts";
import { refreshWeather } from "./weather.ts";
import { adjustWatering, dayFor, DayWeather, HEATWAVE_C, isOutdoor, PlantSpot } from "./weatherRules.ts";

// The public half of the key pair (same value as VAPID_PUBLIC_KEY in the app's config.ts)
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") ??
  "BB7KqIL-eLvwJunVazOR3558bdThbB3CZWV4xw8jRLxL_FQDiZ4bk5V3JDivbKU66oYfJDonl4zCFaHOLCQ72uM";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "https://faseehullahkhan.github.io/Plant-Care-App/";

let VAPID: VapidKeys | null = null;
let CRON_SECRET = "";

/** Load the private key and cron secret from Vault once per function instance. */
const loadKeys = async (admin: SupabaseClient) => {
  if (VAPID) return;
  const { data, error } = await admin.rpc("get_push_config");
  if (error || !data?.vapid_private_key) throw new Error(`Push keys missing: ${error?.message ?? "not in Vault"}`);
  VAPID = { publicKey: VAPID_PUBLIC_KEY, privateKey: data.vapid_private_key, subject: VAPID_SUBJECT };
  CRON_SECRET = data.cron_secret ?? "";
};
const DEFAULT_TZ = "Asia/Karachi";
const DAY_MS = 24 * 60 * 60 * 1000;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

// ---------- Dates in the user's own time zone ----------

const validTz = (tz: string | null | undefined) => {
  if (!tz) return DEFAULT_TZ;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return DEFAULT_TZ;
  }
};

/** "YYYY-MM-DD" and hour (0-23) of an instant, as seen in time zone `tz`. */
const localParts = (d: Date, tz: string) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23",
    }).formatToParts(d).map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
};

const dayDiff = (a: string, b: string) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / DAY_MS);

// ---------- Which plants need care (same rules as utils/reminders.ts in the app) ----------

interface PlantRow {
  id: string;
  user_id: string;
  name: string;
  nickname: string | null;
  watering_frequency: number;
  last_watered: string;
  rotate_every_days: number | null;
  last_rotated: string | null;
  repot_every_months: number | null;
  last_repotted: string | null;
  created_at: string;
  spot: PlantSpot | null;
}

type TaskType = "water" | "rotate" | "repot";
interface Task { plant: string; type: TaskType; daysLeft: number; note?: string }

const TASK_TEXT: Record<TaskType, { verb: string; emoji: string }> = {
  water: { verb: "Water", emoji: "💧" },
  rotate: { verb: "Turn the pot of", emoji: "🔄" },
  repot: { verb: "Repot", emoji: "🪴" },
};

/** Due tasks for one user, adjusted for today's weather when we have it (Karachi users). */
const dueTasks = (plants: PlantRow[], today: string, tz: string, weather: DayWeather | null) => {
  const tasks: Task[] = [];
  const skippedForRain: string[] = [];
  const add = (plant: PlantRow, type: TaskType, due: Date) => {
    const name = plant.nickname || plant.name;
    let daysLeft = dayDiff(localParts(due, tz).date, today);
    let note: string | undefined;
    if (type === "water") {
      const adj = adjustWatering(daysLeft, plant.spot, weather);
      if (adj.skip) {
        if (daysLeft <= 0) skippedForRain.push(name);
        return;
      }
      daysLeft = adj.daysLeft;
      note = adj.note;
    }
    if (daysLeft <= 0) tasks.push({ plant: name, type, daysLeft, note });
  };
  for (const p of plants) {
    add(p, "water", new Date(Date.parse(p.last_watered) + p.watering_frequency * DAY_MS));
    if (p.rotate_every_days) {
      const from = p.last_rotated || p.created_at || p.last_watered;
      add(p, "rotate", new Date(Date.parse(from) + p.rotate_every_days * DAY_MS));
    }
    if (p.repot_every_months) {
      const due = new Date(p.last_repotted || p.created_at || p.last_watered);
      due.setUTCMonth(due.getUTCMonth() + p.repot_every_months);
      add(p, "repot", due);
    }
  }
  // Watering first (most urgent for the plant), then turning, then repotting; most overdue first within each
  const order: Record<TaskType, number> = { water: 0, rotate: 1, repot: 2 };
  tasks.sort((a, b) => order[a.type] - order[b.type] || a.daysLeft - b.daysLeft);
  return { tasks, skippedForRain };
};

const whenText = (daysLeft: number) =>
  daysLeft === 0 ? "Due today." : daysLeft === -1 ? "1 day overdue." : `${-daysLeft} days overdue.`;

/** The weather line that goes at the top of today's notification, if the weather matters for this user. */
const weatherLine = (weather: DayWeather | null, plants: PlantRow[], skippedForRain: string[]) => {
  if (!weather) return "";
  if (skippedForRain.length) {
    const names = skippedForRain.slice(0, 3).join(", ") + (skippedForRain.length > 3 ? "…" : "");
    return `🌧️ Rain expected today, so skip watering ${names}.`;
  }
  if (weather.maxC >= HEATWAVE_C && plants.some((p) => isOutdoor(p.spot) || !p.spot)) {
    return `🔥 Heatwave today (${Math.round(weather.maxC)}°C): water outdoor plants in the evening and shade delicate ones.`;
  }
  return "";
};

const buildMessage = (tasks: Task[], extraLine: string) => {
  const top = extraLine ? `${extraLine}\n` : "";
  if (tasks.length === 0) {
    return { title: "🌿 Plant weather alert", body: extraLine, tag: "peave-daily", url: "./" };
  }
  if (tasks.length === 1) {
    const t = tasks[0];
    return {
      title: `${TASK_TEXT[t.type].emoji} ${TASK_TEXT[t.type].verb} ${t.plant}`,
      body: top + (t.note ? `${t.note}. ` : whenText(t.daysLeft) + " ") + "Tap to open Peave and mark it done.",
      tag: "peave-daily",
      url: "./",
    };
  }
  const shown = tasks.slice(0, 4).map((t) => `${TASK_TEXT[t.type].emoji} ${TASK_TEXT[t.type].verb} ${t.plant}`);
  const more = tasks.length - shown.length;
  return {
    title: `🌿 ${tasks.length} plant tasks today`,
    body: top + shown.join("\n") + (more > 0 ? `\n…and ${more} more` : ""),
    tag: "peave-daily",
    url: "./",
  };
};

// ---------- Sending ----------

interface SubRow { id: string; user_id: string; endpoint: string; p256dh: string; auth: string }

// Only send to the real browser push services, never to any other address a client might save
const PUSH_HOSTS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)$/i;
const isPushServiceUrl = (endpoint: string) => {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && PUSH_HOSTS.test(u.hostname);
  } catch {
    return false;
  }
};

/** Send one message to a list of devices; remove devices the push service says are gone. */
const sendToDevices = async (admin: SupabaseClient, subs: SubRow[], message: unknown) => {
  let sent = 0;
  let failed = 0;
  const gone: string[] = [];
  const ok: string[] = [];
  await Promise.all(subs.map(async (s) => {
    if (!isPushServiceUrl(s.endpoint)) { failed++; gone.push(s.id); return; }
    try {
      const r = await sendPush(s, message, VAPID!, { ttlSeconds: 12 * 60 * 60, topic: "peave-daily" });
      if (r.ok) { sent++; ok.push(s.id); }
      else {
        failed++;
        if (r.gone) gone.push(s.id);
        else console.warn("Push failed", r.status, r.body, new URL(s.endpoint).host);
      }
    } catch (err) {
      failed++;
      console.warn("Push error", err instanceof Error ? err.message : err);
    }
  }));
  if (gone.length) await admin.from("push_subscriptions").delete().in("id", gone);
  if (ok.length) await admin.from("push_subscriptions").update({ last_success_at: new Date().toISOString() }).in("id", ok);
  return { sent, failed, removed: gone.length };
};

const chunk = <T,>(list: T[], size: number) =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size));

/** Hourly job: remind everyone whose reminder time has come today. */
const runDaily = async (admin: SupabaseClient) => {
  const now = new Date();
  // Keep Karachi's forecast fresh for the app and the AI, even before anyone has reminders on
  const karachiDays = await refreshWeather(admin);
  const { data: subsData, error: subsErr } = await admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth");
  if (subsErr) throw subsErr;
  const subs = (subsData ?? []) as SubRow[];
  const userIds = [...new Set(subs.map((s) => s.user_id))];
  const summary = {
    users: userIds.length, reminded: 0, nothingDue: 0, sent: 0, failed: 0, removed: 0,
    weatherDays: karachiDays.length, todayWeather: dayFor(karachiDays, localParts(now, "Asia/Karachi").date),
  };
  if (!userIds.length) return summary;

  for (const ids of chunk(userIds, 200)) {
    const { data: profiles, error: pErr } = await admin
      .from("profiles").select("id, reminder_hour, timezone, last_reminder_on").in("id", ids);
    if (pErr) throw pErr;

    // Only users whose local clock has reached their reminder hour and who weren't reminded today
    const ready = (profiles ?? []).flatMap((p) => {
      const tz = validTz(p.timezone);
      const local = localParts(now, tz);
      if (local.hour < (p.reminder_hour ?? 9) || p.last_reminder_on === local.date) return [];
      return [{ id: p.id as string, tz, today: local.date }];
    });
    if (!ready.length) continue;

    const { data: plantsData, error: plErr } = await admin
      .from("plants")
      .select("id, user_id, name, nickname, watering_frequency, last_watered, rotate_every_days, last_rotated, repot_every_months, last_repotted, created_at, spot")
      .in("user_id", ready.map((r) => r.id));
    if (plErr) throw plErr;
    const plants = (plantsData ?? []) as PlantRow[];

    for (const user of ready) {
      const mine = plants.filter((p) => p.user_id === user.id);
      // Karachi weather only for people on Pakistan time (Peave is Karachi-first for now)
      const weather = user.tz === "Asia/Karachi" ? dayFor(karachiDays, user.today) : null;
      const { tasks, skippedForRain } = dueTasks(mine, user.today, user.tz, weather);
      const extra = weatherLine(weather, mine, skippedForRain);
      if (tasks.length || extra) {
        const r = await sendToDevices(admin, subs.filter((s) => s.user_id === user.id), buildMessage(tasks, extra));
        summary.reminded++;
        summary.sent += r.sent;
        summary.failed += r.failed;
        summary.removed += r.removed;
      } else {
        summary.nothingDue++;
      }
      // Mark today as done either way, so each user gets at most one reminder a day
      await admin.from("profiles").update({ last_reminder_on: user.today }).eq("id", user.id);
    }
  }
  return summary;
};

/** Constant-time compare, so the secret can't be guessed one character at a time. */
const safeEqual = (a: string, b: string) => {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  try {
    await loadKeys(admin);

    // 1. Scheduled job
    const cronHeader = req.headers.get("x-cron-secret");
    if (cronHeader !== null) {
      if (!safeEqual(cronHeader, CRON_SECRET)) return json({ error: "Not allowed" }, 401);
      const summary = await runDaily(admin);
      console.log("Daily reminders", summary);
      return json(summary);
    }

    // 2. A logged-in user
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = token ? await admin.auth.getUser(token) : { data: { user: null } };
    if (!user) return json({ error: "Please log in again." }, 401);

    const body = await req.json().catch(() => ({}));
    if (body?.action !== "test") return json({ error: "Unknown action" }, 400);

    let query = admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").eq("user_id", user.id);
    if (typeof body.endpoint === "string") query = query.eq("endpoint", body.endpoint); // just this device
    const { data: subs, error } = await query;
    if (error) throw error;
    if (!subs?.length) return json({ error: "Notifications aren't turned on for this device yet." }, 400);

    const result = await sendToDevices(admin, subs as SubRow[], {
      title: "🔔 Peave notifications are on",
      body: "You'll get a reminder here when your plants need water, turning or repotting.",
      tag: "peave-test",
      url: "./",
    });
    if (!result.sent) return json({ error: "The notification couldn't be delivered. Try turning notifications off and on again.", ...result }, 502);
    return json(result);
  } catch (err) {
    console.error("push-reminders failed", err);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});
