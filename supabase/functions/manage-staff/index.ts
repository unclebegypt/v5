import { createClient } from "npm:@supabase/supabase-js@2";
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  const respond = (status: number) =>
    Response.json({ ok: status === 200 }, { status, headers });
  if (req.method !== "POST") return respond(405);
  const bearer = req.headers.get("authorization");
  if (!bearer?.startsWith("Bearer ")) return respond(401);
  const url = Deno.env.get("SUPABASE_URL")!;
  const client = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: bearer } },
    auth: { persistSession: false },
  });
  const {
    data: { user },
  } = await client.auth.getUser(bearer.slice(7));
  if (!user) return respond(401);
  const { data: owner } = await client
    .from("admin_users")
    .select("id")
    .eq("auth_user_id", user.id)
    .eq("is_active", true)
    .eq("role", "owner")
    .maybeSingle();
  if (!owner) return respond(403);
  const body = await req.json().catch(() => null);
  if (
    !body ||
    !["staff", "owner"].includes(body.role) ||
    typeof body.password !== "string" ||
    body.password.length < 12 ||
    typeof body.email !== "string" ||
    typeof body.display_name !== "string" ||
    !body.display_name.trim() ||
    body.display_name.length > 48
  )
    return respond(400);
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const email = body.email.trim().toLowerCase();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: body.password,
    email_confirm: true,
  });
  if (error) return respond(409);
  // Use the caller's RLS context again, in case their access changed mid-request.
  const result = await client
    .from("admin_users")
    .insert({
      email,
      display_name: body.display_name.trim(),
      auth_user_id: data.user.id,
      role: body.role,
    });
  if (result.error) {
    await admin.auth.admin.deleteUser(data.user.id);
    return respond(409);
  }
  return respond(200);
});
