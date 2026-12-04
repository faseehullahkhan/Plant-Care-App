// Peave AI function: runs on Supabase's servers, so the Gemini key is never sent to the browser.
// - Only logged-in users can call it (Supabase checks the login token)
// - AI scans are limited per month by the user's plan (Free / Plus / Pro); Explore browsing has a daily cap
// - Prompts and response formats live here, so the browser can only ask for known actions
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { GoogleGenAI, Type } from "npm:@google/genai@1";

const AI_MODEL = Deno.env.get("AI_MODEL") ?? "gemini-3.5-flash-lite";
const BROWSE_DAILY_LIMIT = Number(Deno.env.get("AI_BROWSE_DAILY_LIMIT") ?? "30");

// Which actions count as a "scan" (limited per month by plan). Explore browsing is counted separately.
const BROWSE_ACTIONS = new Set(["popular", "search"]);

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

// Extra care fields Peave shows for every plant.
const careProfileProperties = {
  wateringFrequency: {
    type: Type.NUMBER,
    description: 'The ideal watering frequency in number of days. For example, 7 for once a week.'
  },
  sunlight: {
    type: Type.STRING,
    description: 'A concise description of the ideal sunlight. For example, "Bright, indirect light".'
  },
  temperature: {
    type: Type.STRING,
    description: 'The ideal temperature range. For example, "18-29°C".'
  },
  scientificName: { type: Type.STRING, description: 'The botanical (Latin) name, e.g. "Monstera deliciosa".' },
  placement: { type: Type.STRING, description: 'Where to keep it at home, in one sentence. Mention hot climates like Pakistan if relevant, e.g. "Near an east-facing window, away from afternoon sun and AC vents."' },
  companionPlants: { type: Type.ARRAY, items: { type: Type.STRING }, description: '2-4 plants that grow well next to it (similar light and water needs).' },
  history: { type: Type.STRING, description: 'Where the plant comes from and one interesting fact, in 1-2 sentences.' },
  rotateEveryDays: { type: Type.NUMBER, description: 'How often to turn the pot so all sides get light, in days (usually 7-14).' },
  repotEveryMonths: { type: Type.NUMBER, description: 'How often it usually needs a bigger pot, in months (usually 12-24).' },
};

const plantCareSchema = {
  type: Type.OBJECT,
  properties: careProfileProperties,
  required: ['wateringFrequency', 'sunlight', 'temperature', 'placement', 'companionPlants', 'history', 'rotateEveryDays', 'repotEveryMonths']
};

const plantIdentificationSchema = {
  type: Type.OBJECT,
  properties: {
    isPlant: { type: Type.BOOLEAN, description: 'True if the photo clearly shows a plant.' },
    notPlantMessage: { type: Type.STRING, description: 'Only if isPlant is false: a short friendly message asking for a clear photo of a plant.' },
    name: { type: Type.STRING, description: 'The common English name of the plant. Empty if isPlant is false.' },
    confidence: { type: Type.NUMBER, description: 'How sure you are about the name, from 0 to 100.' },
    condition: { type: Type.STRING, description: 'The plant\'s visible condition in one sentence, e.g. "Healthy with new growth" or "Lower leaves yellowing, likely overwatered".' },
    ...careProfileProperties,
  },
  required: ['isPlant']
};

const popularPlantsSchema = {
    type: Type.ARRAY,
    items: {
        type: Type.OBJECT,
        properties: {
            name: { type: Type.STRING, description: "The common name of the plant." },
            description: { type: Type.STRING, description: "A brief, engaging one-sentence description of the plant." },
            sunlight: { type: Type.STRING, description: "A concise description of ideal sunlight conditions." },
            watering: { type: Type.STRING, description: "A concise description of ideal watering frequency." },
            temperature: { type: Type.STRING, description: "The ideal temperature range, e.g., '18-26°C'." },
        },
        required: ['name', 'description', 'sunlight', 'watering', 'temperature']
    }
};

const aiCareTipSchema = {
    type: Type.OBJECT,
    properties: {
        tips: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'A list of 2-3 detailed, actionable care tips for the plant. Each tip should be a short, complete sentence.'
        }
    },
    required: ['tips']
};

const aiCareTipWithImageSchema = {
    type: Type.OBJECT,
    properties: {
        isMatch: {
            type: Type.BOOLEAN,
            description: "True if the uploaded image is a match for the plant, false otherwise."
        },
        mismatchMessage: {
            type: Type.STRING,
            description: "The exact message to show if the image is not a match. Only present if isMatch is false. For example: 'This photo doesn't seem to be a [Plant Name]. Please upload a picture of the correct plant to get an accurate care tip.'"
        },
        tips: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'A list of 2-3 detailed, actionable care tips based on the image. Each tip should be a short, complete sentence. Only present if isMatch is true.'
        }
    },
    required: ['isMatch']
};

const aiHealthCheckSchema = {
  type: Type.OBJECT,
  properties: {
    isMatch: {
      type: Type.BOOLEAN,
      description: "True if the uploaded image is a match for the plant, false otherwise."
    },
    mismatchMessage: {
      type: Type.STRING,
      description: "The exact message to show if the image is not a match. Only present if isMatch is false. For example: 'This photo doesn't seem to be a [Plant Name]. Please upload a picture of the correct plant for an accurate health check.'"
    },
    healthScore: {
      type: Type.NUMBER,
      description: 'A score from 1 to 100 representing the plant\'s overall health. Only present if isMatch is true.'
    },
    overallAssessment: {
      type: Type.STRING,
      description: 'A brief, one-sentence summary of the plant\'s condition. Only present if isMatch is true.'
    },
    positiveSigns: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'A list of positive observations. Only present if isMatch is true. If none, return an empty array.'
    },
    potentialIssues: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          issue: { type: Type.STRING, description: 'The name of the observed issue. e.g., "Yellowing Leaves", "Brown Spots", "Wilting".' },
          possibleCause: { type: Type.STRING, description: 'The likely cause of the issue. e.g., "Overwatering or nutrient deficiency", "Fungal infection or sun scorch".' },
          boundingBox: {
            type: Type.OBJECT,
            description: 'The bounding box coordinates of the issue on the image, normalized from 0 to 1. Only include if a specific area can be identified.',
            properties: {
              x1: { type: Type.NUMBER, description: 'Normalized top-left x-coordinate (from 0.0 to 1.0).' },
              y1: { type: Type.NUMBER, description: 'Normalized top-left y-coordinate (from 0.0 to 1.0).' },
              x2: { type: Type.NUMBER, description: 'Normalized bottom-right x-coordinate (from 0.0 to 1.0).' },
              y2: { type: Type.NUMBER, description: 'Normalized bottom-right y-coordinate (from 0.0 to 1.0).' },
            },
            required: ['x1', 'y1', 'x2', 'y2']
          }
        },
        required: ['issue', 'possibleCause']
      },
      description: 'A list of potential problems observed. Only present if isMatch is true. If the plant is perfectly healthy, return an empty array.'
    },
    recommendations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'A list of actionable recommendations. Only present if isMatch is true.'
    }
  },
  required: ['isMatch']
};


// ---------------- Gemini helper ----------------

const ai = new GoogleGenAI({ apiKey: Deno.env.get("GEMINI_API_KEY") ?? "" });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Image = { data: string; mimeType: string };
const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BASE64 = 7_000_000; // about 5 MB of image

function checkImage(image: unknown): Image {
  const img = image as Image;
  if (!img || typeof img.data !== "string" || !ALLOWED_MIME.includes(img.mimeType)) {
    throw new UserError("Please upload a JPG, PNG or WebP photo.");
  }
  if (img.data.length > MAX_IMAGE_BASE64) throw new UserError("The photo is too big. Please use one under 5 MB.");
  return img;
}

function cleanText(value: unknown, max = 100): string {
  if (typeof value !== "string" || !value.trim()) throw new UserError("Missing text input.");
  return value.trim().slice(0, max);
}

// Gemini's free tier is sometimes overloaded (503), occasionally rambles until its answer is cut off
// (broken JSON), and once in a while just hangs. Each try gets a time limit and a length cap;
// a failed try is retried, and the last try goes to a backup model.
const FALLBACK_MODEL = Deno.env.get("AI_FALLBACK_MODEL") ?? "gemini-3.5-flash";
const ATTEMPT_TIMEOUT_MS = 25_000;
const MAX_ATTEMPTS = 3;

async function generateJson(contents: unknown, schema: unknown) {
  let lastStatus = 0;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const model = attempt === MAX_ATTEMPTS && FALLBACK_MODEL ? FALLBACK_MODEL : AI_MODEL;
    try {
      const res = await ai.models.generateContent({
        model,
        // deno-lint-ignore no-explicit-any
        contents: contents as any,
        config: {
          responseMimeType: "application/json",
          responseSchema: schema,
          temperature: 0.4,
          maxOutputTokens: 4096,
          abortSignal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
        },
      });
      const text = (res.text ?? "").trim();
      if (!text) throw Object.assign(new Error("Empty AI answer"), { status: 502 });
      return JSON.parse(text); // a cut-off answer throws here and is retried
    } catch (err) {
      // deno-lint-ignore no-explicit-any
      const status = (err as any)?.status ?? 0;
      if (status === 429) throw new UserError("The free AI limit is used up for now. Please wait a minute and try again.", 429);
      if (status !== 404) lastStatus = status; // 404 = backup model not available, keep the first reason
      console.error(`AI attempt ${attempt} (${model}) failed:`, status || (err as Error)?.name, (err as Error)?.message?.slice(0, 200));
      if (attempt < MAX_ATTEMPTS) await wait(800 * attempt);
    }
  }
  if (lastStatus === 503) throw new UserError("The AI is very busy right now. Please try again in a minute.", 503);
  throw new UserError("The AI didn't answer properly this time. Please try again.", 502);
}

// ---------------- Actions ----------------

// deno-lint-ignore no-explicit-any
type Plant = { name: string; lastWatered: string; wateringFrequency: number } & Record<string, any>;

function checkPlant(p: unknown): Plant {
  const plant = p as Plant;
  if (!plant || typeof plant.name !== "string") throw new UserError("Missing plant.");
  return { ...plant, name: plant.name.slice(0, 100) };
}

// deno-lint-ignore no-explicit-any
const actions: Record<string, (body: any) => Promise<unknown>> = {
  async identify(body) {
    const image = checkImage(body.image);
    const result = await generateJson({
      parts: [
        { inlineData: image },
        { text: `You are a plant expert. Look at this photo.
1. If it does NOT clearly show a plant, set isPlant to false and give a short notPlantMessage.
2. If it does, set isPlant to true, identify the plant (common name + scientific name), say how confident you are (0-100), describe its visible condition in one sentence, and fill in its full care profile.` },
      ],
    }, plantIdentificationSchema);
    if (result.isPlant && (!result.name || typeof result.wateringFrequency !== "number")) {
      throw new UserError("The AI could not read this photo well. Try a clearer photo of the whole plant.");
    }
    return result;
  },

  async careInfo(body) {
    const name = cleanText(body.plantName);
    const info = await generateJson(`For a plant named '${name}', provide its full care profile for a home grower.`, plantCareSchema);
    if (typeof info.wateringFrequency !== "number" || typeof info.sunlight !== "string") {
      throw new UserError(`Could not get care information for ${name}.`);
    }
    return info;
  },

  async careTip(body) {
    const plant = checkPlant(body.plant);
    const lastWatered = new Date(plant.lastWatered).toDateString();
    if (body.image) {
      const image = checkImage(body.image);
      return generateJson({
        parts: [
          { inlineData: image },
          { text: `Analyze the provided image and determine if it is a photo of a '${plant.name}'.
1. If it is NOT a match: set isMatch to false and mismatchMessage to exactly: "This photo doesn't seem to be a ${plant.name}. Please upload a picture of the correct plant to get an accurate care tip."
2. If it IS a match: set isMatch to true. Look at its health (leaf colour, wilting, spots, soil). It was last watered on ${lastWatered}. Give 2-3 personalized, actionable tips.` },
        ],
      }, aiCareTipWithImageSchema);
    }
    const result = await generateJson(
      `Provide a personalized care guide for a '${plant.name}'. It was last watered on ${lastWatered} and should be watered every ${plant.wateringFrequency} days. Give 2-3 actionable tips.`,
      aiCareTipSchema,
    );
    return { isMatch: true, tips: result.tips ?? [] };
  },

  async healthCheck(body) {
    const plant = checkPlant(body.plant);
    const image = checkImage(body.image);
    return generateJson({
      parts: [
        { inlineData: image },
        { text: `Act as a plant health expert.
1. First decide if the image shows a '${plant.name}'.
2. If NOT: set isMatch to false and mismatchMessage to exactly: "This photo doesn't seem to be a ${plant.name}. Please upload a picture of the correct plant for an accurate health check."
3. If it does: set isMatch to true and assess health only from what is visible. For each visible issue give a boundingBox (normalized 0-1) when you can point to an area. Give specific, practical recommendations.` },
      ],
    }, aiHealthCheckSchema);
  },

  async popular() {
    const plants = await generateJson(
      "List 8 popular and diverse indoor plants that also grow well in hot climates like Pakistan. For each plant, provide its name, a short one-sentence description, and basic care info (sunlight, watering, temperature).",
      popularPlantsSchema,
    );
    return Array.isArray(plants) ? plants : [];
  },

  async search(body) {
    const term = cleanText(body.term, 60);
    const plants = await generateJson(
      `Search for indoor plants related to the term "${term}". Return up to 6 matching plants (just one if the term names one specific plant, or an empty array if nothing matches). For each plant, provide its name, a short one-sentence description, and basic care info (sunlight, watering, temperature).`,
      popularPlantsSchema,
    );
    return Array.isArray(plants) ? plants : [];
  },
};

// ---------------- Request handler ----------------

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    if (!Deno.env.get("GEMINI_API_KEY")) {
      throw new UserError("The AI is not set up yet: add GEMINI_API_KEY in Supabase Edge Function secrets.", 500);
    }

    // Who is calling? (Supabase already checked the token is valid; here we read the user id.)
    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: { user } } = await admin.auth.getUser(token);
    if (!user) throw new UserError("Please log in again.", 401);

    const body = await req.json();
    const handler = actions[body?.action];
    if (!handler) throw new UserError("Unknown action.");

    // Count this call, then check it against the user's plan
    const kind = BROWSE_ACTIONS.has(body.action) ? "browse" : "scan";
    const { data: usageRows, error: usageError } = await admin.rpc("increment_ai_usage", { p_user: user.id, p_kind: kind });
    if (usageError) throw usageError;
    const usage = (usageRows as { today_count: number; month_count: number }[])[0];

    if (kind === "browse") {
      if (usage.today_count > BROWSE_DAILY_LIMIT) {
        throw new UserError("You've explored a lot today! Explore resets tomorrow.", 429);
      }
    } else {
      const { data: plan, error: planError } = await admin
        .from("profiles")
        .select("plans(name, monthly_scans)")
        .eq("id", user.id)
        .single();
      if (planError) throw planError;
      // deno-lint-ignore no-explicit-any
      const p = (plan as any).plans as { name: string; monthly_scans: number };
      if (usage.month_count > p.monthly_scans) {
        throw new UserError(
          `You've used all ${p.monthly_scans} AI scans on the ${p.name} plan this month. Upgrade for more scans.`,
          429,
        );
      }
    }

    return json({ data: await handler(body) });
  } catch (err) {
    if (err instanceof UserError) return json({ error: err.message }, err.status);
    console.error(err);
    return json({ error: "Something went wrong with the AI. Please try again." }, 500);
  }
});
