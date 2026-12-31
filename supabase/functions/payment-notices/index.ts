// Notifications about payments:
//  - "submitted": a user says they paid -> tell the owner(s)
//  - "decided":   the owner approved or rejected it -> tell the user
//  - "renewals":  daily job -> remind people 3 days before, 1 day before and on the day their plan ends
// The messages are built from the database, never from what the phone sends.
import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2";
import { sendPush, VapidKeys } from "../push-reminders/webpush.ts";

const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") ??
  "BB7KqIL-eLvwJunVazOR3558bdThbB3CZWV4xw8jRLxL_FQDiZ4bk5V3JDivbKU66oYfJDonl4zCFaHOLCQ72uM";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "https://faseehullahkhan.github.io/Plant-Care-App/";
const DAY_MS = 24 * 60 * 60 * 1000;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const rupees = (n: number) => `Rs ${n.toLocaleString("en-PK")}`;

const notify = async (admin: SupabaseClient, keys: VapidKeys, userIds: string[], title: string, body: string) => {
  if (!userIds.length) return 0;
  const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").in("user_id", userIds);
  let sent = 0;
  await Promise.all((subs ?? []).map(async (s) => {
    try {
      const r = await sendPush(s, { title, body, tag: "peave-payment", url: "./" }, keys, { ttlSeconds: 24 * 60 * 60, topic: "peave-payment" });
      if (r.ok) sent++;
      else if (r.gone) await admin.from("push_subscriptions").delete().eq("id", s.id);
    } catch (err) {
      console.warn("Payment notice failed", err instanceof Error ? err.message : err);
    }
  }));
  return sent;
};

/** Calendar days from today until `iso`, in Karachi. */
const daysUntil = (iso: string) => {
  const day = (d: Date) => Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(d));
  return Math.round((day(new Date(iso)) - day(new Date())) / DAY_MS);
};

const sameSecret = (a: string, b: string) => {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const { data: config, error } = await admin.rpc("get_push_config");
    if (error || !config?.vapid_private_key) throw new Error("Push keys missing");
    const keys: VapidKeys = { publicKey: VAPID_PUBLIC_KEY, privateKey: config.vapid_private_key, subject: VAPID_SUBJECT };

    // Daily job
    const cronSecret = req.headers.get("x-cron-secret");
    if (cronSecret !== null) {
      if (!sameSecret(cronSecret, config.cron_secret ?? "")) return json({ error: "Not allowed" }, 401);
      const { data: ending, error: endingError } = await admin.from("profiles").select("id, plan_expires_at, plans(name)")
        .neq("plan", "free").gte("plan_expires_at", new Date(Date.now() - DAY_MS).toISOString())
        .lte("plan_expires_at", new Date(Date.now() + 4 * DAY_MS).toISOString());
      if (endingError) throw endingError;
      let sent = 0;
      for (const p of ending ?? []) {
        const days = daysUntil(p.plan_expires_at);
        if (![3, 1, 0].includes(days)) continue;
        const name = (p.plans as unknown as { name: string }).name;
        const when = days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
        sent += await notify(admin, keys, [p.id], `Your ${name} plan ends ${when}`, "Open Plans in Peave to renew. Your plants stay safe either way.");
      }
      return json({ checked: ending?.length ?? 0, sent });
    }

    // A logged-in person
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await admin.auth.getUser(token);
    if (!user) return json({ error: "Please log in again." }, 401);
    const { action, id } = await req.json().catch(() => ({}));
    if (typeof id !== "string") return json({ error: "Missing payment." }, 400);
    const { data: pay } = await admin.from("payments").select("user_id, amount_pkr, status, note, transaction_id, plans(name)").eq("id", id).maybeSingle();
    if (!pay) return json({ error: "Payment not found." }, 404);
    const plan = (pay.plans as unknown as { name: string }).name;
    const { data: admins } = await admin.from("admins").select("user_id");
    const adminIds = (admins ?? []).map((a) => a.user_id as string);

    if (action === "submitted" && pay.user_id === user.id && pay.status === "pending") {
      return json({ sent: await notify(admin, keys, adminIds, `${rupees(pay.amount_pkr)} for ${plan}: please check`, `Transaction ID ${pay.transaction_id}. Check it in JazzCash, then approve it in Peave.`) });
    }
    if (action === "decided" && adminIds.includes(user.id) && pay.user_id && pay.status !== "pending") {
      const [title, body] = pay.status === "approved"
        ? [`Your ${plan} plan is on`, "Thank you for supporting Peave. Open the app to use it."]
        : ["We couldn't confirm your payment", pay.note || "Please check the transaction ID and send it again in Plans."];
      return json({ sent: await notify(admin, keys, [pay.user_id], title, body) });
    }
    return json({ error: "Not allowed" }, 403);
  } catch (err) {
    console.error("payment-notices failed", err);
    return json({ error: "Something went wrong." }, 500);
  }
});
