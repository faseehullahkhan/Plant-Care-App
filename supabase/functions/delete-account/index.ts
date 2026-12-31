// Permanently deletes the caller's own Peave account: photos first, then the account.
// Everything else (profile, plants, AI usage, waitlist, push devices) is removed by the database
// together with the account ("on delete cascade").
// - The user is taken from the login token, so nobody can delete someone else's account
// - The password is checked again here, so an unlocked phone isn't enough
import { createClient } from "npm:@supabase/supabase-js@2";

const PHOTO_BUCKET = "plant-photos";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const newClient = () =>
  createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const admin = newClient();
    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const { data: { user } } = await admin.auth.getUser(token);
    if (!user?.email) return json({ error: "Please log in again." }, 401);

    const { password } = await req.json().catch(() => ({ password: null }));
    if (typeof password !== "string" || !password) return json({ error: "Please enter your password." }, 400);

    // A separate client, because logging in changes who that client acts as
    const { data: check, error: checkError } = await newClient().auth.signInWithPassword({ email: user.email, password });
    if (checkError && checkError.status !== 400) {
      return json({ error: "Your password could not be checked right now. Please try again in a few minutes." }, 503);
    }
    if (checkError || check.user?.id !== user.id) return json({ error: "That password is not correct." }, 403);

    // Photos live in the user's own folder: <user id>/<file>
    const bucket = admin.storage.from(PHOTO_BUCKET);
    for (;;) {
      const { data: files, error } = await bucket.list(user.id, { limit: 100 });
      if (error) throw error;
      if (!files.length) break;
      const { data: removed, error: removeError } = await bucket.remove(files.map((f) => `${user.id}/${f.name}`));
      if (removeError) throw removeError;
      if (!removed?.length) throw new Error("Photos could not be removed");
    }

    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) throw deleteError;
    return json({ data: { deleted: true } });
  } catch (err) {
    console.error("Account deletion failed:", err);
    return json({ error: "Your account could not be deleted right now. Please try again, or email us." }, 500);
  }
});
