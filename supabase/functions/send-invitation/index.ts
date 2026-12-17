import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status: number) =>
  Response.json({ sent: status === 200 }, { status, headers });
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return reply(405);
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return reply(401);
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const key = Deno.env.get("SUPABASE_ANON_KEY")!;
    const caller = createClient(url, key, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false },
    });
    const { sid, id } = await req.json();
    if (typeof sid !== "string" || typeof id !== "string") return reply(400);
    // PostgREST validates the caller JWT. No privileged operation before this admin-only RPC succeeds.
    const { data: email, error } = await caller.rpc("invite_recipient", {
      sid,
      invitation_id: id,
    });
    if (error || !email)
      return reply(error?.message === "Retry after a minute" ? 429 : 403);
    const redirectTo =
      "https://sakshikp1401-lab.github.io/SocietyShield/app/?invite=" +
      encodeURIComponent(id);
    const service = createClient(
      url,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false } },
    );
    const invite = await service.auth.admin.inviteUserByEmail(email, {
      redirectTo,
    });
    if (!invite.error) return reply(200);
    if (
      !["email_exists", "user_already_exists"].includes(invite.error.code ?? "")
    )
      return reply(502);
    // Registered users keep their credentials. Send a one-time sign-in link via the same SMTP provider.
    const separate = createClient(url, key, {
      auth: { persistSession: false },
    });
    const result = await separate.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: redirectTo },
    });
    return reply(result.error ? 502 : 200);
  } catch {
    return reply(500);
  }
});
