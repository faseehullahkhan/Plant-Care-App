// Peave plant pages (Explore → tap a plant): one blog-style page per plant, shared by all users.
//
//  - Karachi care guide: written by Gemini once per plant, saved for 30 days. Generating a new guide uses
//    one of the user's daily AI lookups (the same allowance as Explore search); reading a saved one is free.
//  - Quick facts: Wikipedia page summary (free, CC BY-SA; the app credits and links Wikipedia). 30 days.
//  - Latest news: the app links out to a live news search for the plant (no news content is stored or shown
//    here). Free news APIs either block servers like Supabase's or don't allow commercial apps.
//
// Everything is saved in public.plant_pages, so outside services are called rarely.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2";
import { GoogleGenAI, Type } from "npm:@google/genai@1";

const AI_MODEL = Deno.env.get("AI_MODEL") ?? "gemini-3.5-flash-lite";
const FALLBACK_MODEL = Deno.env.get("AI_FALLBACK_MODEL") ?? "gemini-3.5-flash";
const BROWSE_DAILY_LIMIT = Number(Deno.env.get("AI_BROWSE_DAILY_LIMIT") ?? "30");
const USER_AGENT = "Peave/1.0 (https://faseehullahkhan.github.io/Plant-Care-App/; plant care app)";

const GUIDE_DAYS = 30;
const WIKI_DAYS = 30;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

class UserError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

const olderThan = (iso: string | null | undefined, ms: number) => !iso || Date.now() - Date.parse(iso) > ms;
const DAY = 24 * 60 * 60 * 1000;

// ---------------- AI care guide ----------------

const guideSchema = {
  type: Type.OBJECT,
  properties: {
    isPlant: { type: Type.BOOLEAN, description: "False if the name is not a real plant." },
    scientificName: { type: Type.STRING, description: "Botanical (Latin) name, e.g. \"Epipremnum aureum\"." },
    otherNames: { type: Type.ARRAY, items: { type: Type.STRING }, description: "0-3 other common names, including Urdu or local Pakistani names if well known." },
    family: { type: Type.STRING, description: "Plant family, e.g. \"Araceae\"." },
    origin: { type: Type.STRING, description: "Native region in a few words." },
    overview: { type: Type.STRING, description: "2-3 friendly sentences introducing the plant for a home gardener in Karachi." },
    difficulty: { type: Type.STRING, description: "Exactly one of: Easy, Medium, Hard (for Karachi homes)." },
    petSafety: { type: Type.STRING, description: "Is it safe for cats, dogs and children? One short sentence. Say if it is toxic." },
    light: { type: Type.STRING, description: "Best light and spot in a Karachi home or balcony, 1-2 sentences." },
    watering: { type: Type.STRING, description: "General watering rule, 1-2 sentences." },
    seasons: {
      type: Type.OBJECT,
      description: "How care changes through Karachi's year.",
      properties: {
        summer: { type: Type.STRING, description: "Hot summer (March-June, 35-42°C heatwaves): 1-2 sentences." },
        monsoon: { type: Type.STRING, description: "Monsoon (July-September, humid, heavy rain): 1-2 sentences." },
        winter: { type: Type.STRING, description: "Mild winter (December-February, about 12-27°C): 1-2 sentences." },
      },
      required: ["summer", "monsoon", "winter"],
    },
    soilAndPot: { type: Type.STRING, description: "Soil mix and pot advice using things sold in Karachi nurseries, 1-2 sentences." },
    waterQuality: { type: Type.STRING, description: "How this plant copes with Karachi's hard, salty or tanker water and what to do, 1-2 sentences." },
    commonProblems: {
      type: Type.ARRAY,
      description: "3-5 problems Karachi owners often see with this plant.",
      items: {
        type: Type.OBJECT,
        properties: {
          problem: { type: Type.STRING, description: "What the owner sees, e.g. \"Brown, crispy leaf tips\"." },
          cause: { type: Type.STRING, description: "Most likely cause in Karachi." },
          fix: { type: Type.STRING, description: "What to do, in one or two short sentences." },
        },
        required: ["problem", "cause", "fix"],
      },
    },
    propagation: { type: Type.STRING, description: "How to grow a new plant from it, and the best month in Karachi. 1-2 sentences." },
    tips: { type: Type.ARRAY, items: { type: Type.STRING }, description: "4-6 practical tips, one sentence each." },
    funFacts: { type: Type.ARRAY, items: { type: Type.STRING }, description: "2-4 interesting, well-established facts. No made-up numbers." },
  },
  // Every section is required, so the AI can't answer with a half-empty guide
  required: [
    "isPlant", "scientificName", "family", "origin", "overview", "difficulty", "petSafety", "light", "watering",
    "seasons", "soilAndPot", "waterQuality", "commonProblems", "propagation", "tips", "funFacts",
  ],
};

const ai = new GoogleGenAI({ apiKey: Deno.env.get("GEMINI_API_KEY") ?? "" });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Ask Gemini for JSON. Busy, cut-off or incomplete answers are retried (the last try on a backup model). */
// deno-lint-ignore no-explicit-any
async function generateJson(prompt: string, schema: unknown, isComplete: (answer: any) => boolean = () => true) {
  let lastStatus = 0;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const model = attempt === 3 && FALLBACK_MODEL ? FALLBACK_MODEL : AI_MODEL;
    try {
      const res = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: schema,
          temperature: 0.3,
          maxOutputTokens: 8192, // a full guide is long; a cut-off answer would be retried
          abortSignal: AbortSignal.timeout(30_000),
        },
      });
      const text = (res.text ?? "").trim();
      if (!text) throw Object.assign(new Error("Empty AI answer"), { status: 502 });
      const answer = JSON.parse(text);
      if (!isComplete(answer)) throw Object.assign(new Error("Incomplete AI answer"), { status: 502 });
      return answer;
    } catch (err) {
      // deno-lint-ignore no-explicit-any
      const status = (err as any)?.status ?? 0;
      if (status === 429) throw new UserError("The free AI limit is used up for now. Please try again in a minute.", 429);
      if (status !== 404) lastStatus = status;
      console.error(`Guide attempt ${attempt} (${model}) failed:`, status || (err as Error)?.name, (err as Error)?.message?.slice(0, 200));
      if (attempt < 3) await wait(status === 503 ? 2500 * attempt : 800 * attempt); // busy: give Google a moment
    }
  }
  if (lastStatus === 503) throw new UserError("The AI is very busy right now. Please try again in a minute.", 503);
  throw new UserError("The AI didn't answer properly this time. Please try again.", 502);
}

const writeGuide = async (name: string) => {
  const guide = await generateJson(`You are a friendly plant expert writing a care page for "${name}" in Peave, a plant care app for Karachi, Pakistan.
Karachi: hot, semi-arid coastal city. Summer heatwaves of 40°C or more, strong afternoon sun, dust and sea salt on leaves,
tap water that is often hard or salty and many homes use water tankers (salt builds up in pots), humid sea air, a July-September monsoon,
a mild dry winter. Most people grow in pots on balconies, windowsills and rooftops; indoor light is often limited and air-conditioning dries the air.
Write simple, practical English. Only state facts you are confident about; leave out anything uncertain. Use °C.
Fill in every field. If "${name}" is not a real plant, set isPlant to false and use empty text and empty lists for the rest.`,
    guideSchema,
    // A real plant needs at least the main sections; otherwise ask again
    (g) => g?.isPlant === false ||
      (typeof g?.overview === "string" && g.overview.length > 20 && typeof g?.watering === "string" &&
        !!g?.seasons?.summer && Array.isArray(g?.tips) && g.tips.length > 0),
  );
  if (!guide?.isPlant) return { isPlant: false };
  return guide;
};

// ---------------- Wikipedia ----------------

const wikiSummary = async (title: string) => {
  const res = await fetch(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.trim().replace(/ /g, "_"))}?redirect=true`,
    { headers: { "User-Agent": USER_AGENT, "Api-User-Agent": USER_AGENT }, signal: AbortSignal.timeout(10_000) },
  );
  if (!res.ok) return null;
  const d = await res.json();
  if (d?.type === "disambiguation" || !d?.extract) return null;
  return {
    title: d.title as string,
    extract: (d.extract as string).slice(0, 1500),
    url: (d.content_urls?.desktop?.page as string) ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(d.title)}`,
    image: (d.originalimage?.source ?? d.thumbnail?.source ?? null) as string | null,
  };
};

/** Try the scientific name first (common names are often ambiguous, like "Money plant"). */
const findWiki = async (name: string, scientificName?: string) => {
  for (const title of [scientificName, name].filter((t): t is string => !!t && t.length > 2)) {
    try {
      const w = await wikiSummary(title);
      if (w) return w;
    } catch (err) {
      console.warn("Wikipedia failed for", title, err instanceof Error ? err.message : err);
    }
  }
  return null;
};

// ---------------- Request ----------------

const slugOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9 \-']/g, "").replace(/\s+/g, " ").trim();

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const admin: SupabaseClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false },
    });
    const { data: { user } } = await admin.auth.getUser(token);
    if (!user) throw new UserError("Please log in again.", 401);

    const body = await req.json().catch(() => ({}));
    const name = typeof body?.name === "string" ? body.name.trim().slice(0, 60) : "";
    const slug = slugOf(name);
    if (slug.length < 2) throw new UserError("Missing plant name.");

    const { data: row } = await admin.from("plant_pages").select("*").eq("slug", slug).maybeSingle();
    const update: Record<string, unknown> = {};
    let guide = row?.guide ?? null;
    let guideError: string | null = null;

    // 1. Care guide (AI) — only when missing or a month old
    if (!guide || olderThan(row?.guide_updated_at, GUIDE_DAYS * DAY)) {
      const { data: quota, error: qErr } = await admin.rpc("use_ai_quota", {
        p_user: user.id, p_kind: "browse", p_daily_limit: BROWSE_DAILY_LIMIT, p_monthly_limit: null,
      });
      if (qErr) throw qErr;
      if (!(quota as { allowed: boolean }[])?.[0]?.allowed) {
        guideError = "You've used a lot of AI lookups today, so the care guide will appear tomorrow.";
      } else {
        try {
          guide = await writeGuide(name);
          update.guide = guide;
          update.guide_updated_at = new Date().toISOString();
        } catch (err) {
          await admin.rpc("refund_ai_usage", { p_user: user.id, p_kind: "browse" });
          guideError = err instanceof UserError ? err.message : "The care guide couldn't be written right now. Please try again.";
          console.error("Guide failed", err);
        }
      }
    }
    if (guide && guide.isPlant === false) {
      return json({ data: { name, notAPlant: true } });
    }
    const scientificName: string | undefined = guide?.scientificName || undefined;

    // 2. Wikipedia facts
    let wiki = row?.wiki ?? null;
    if (!wiki || olderThan(row?.wiki_updated_at, WIKI_DAYS * DAY)) {
      const fresh = await findWiki(name, scientificName);
      if (fresh) {
        wiki = fresh;
        update.wiki = fresh;
        update.wiki_updated_at = new Date().toISOString();
      }
    }

    if (Object.keys(update).length) {
      const { error } = await admin.from("plant_pages").upsert({ slug, name: row?.name ?? name, ...update });
      if (error) console.error("Saving plant page failed", error.message);
    }

    return json({
      data: {
        name: row?.name ?? name,
        guide,
        guideError,
        guideUpdatedAt: (update.guide_updated_at as string) ?? row?.guide_updated_at ?? null,
        wiki,
      },
    });
  } catch (err) {
    if (err instanceof UserError) return json({ error: err.message }, err.status);
    console.error(err);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});
