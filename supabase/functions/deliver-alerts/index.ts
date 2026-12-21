import { wake } from "./firebase.ts";
import webpush from "npm:web-push@3.6.7";
const env = (name: string) => Deno.env.get(name)!;
webpush.setVapidDetails(
  "https://sakshikp1401-lab.github.io/SocietyShield/",
  env("SS_VAPID_PUBLIC"),
  env("SS_VAPID_PRIVATE"),
);
type Job = {
  preview?: Record<string, string>;
  device: string;
  registration?: string;
  notice: string;
  sid: string;
  renewal: boolean;
  subscription: { endpoint: string; keys: { auth: string; p256dh: string } };
};
Deno.serve(async (req) => {
  const secret = req.headers.get("x-dispatch");
  if (req.method !== "POST" || !secret)
    return new Response(null, { status: 403 });
  async function rpc(results?: unknown) {
    const key = env("SUPABASE_SERVICE_ROLE_KEY");
    const response = await fetch(
      env("SUPABASE_URL") + "/rest/v1/rpc/dispatch_web",
      {
        method: "POST",
        headers: {
          apikey: key,
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ secret, results }),
      },
    );
    if (!response.ok) throw Error("dispatch denied");
    return (await response.json()) as Job[];
  }
  try {
    if (req.headers.get("x-fcm-check") === "validate") {
      await rpc([]);
      const status = await wake();
      return Response.json({ status }, { status: status === "ok" ? 200 : 502 });
    }
    const jobs = await rpc();
    const results = await Promise.all(
      jobs.map(
        async ({
          device,
          notice,
          sid,
          renewal,
          preview,
          subscription,
          registration,
        }) => {
          let status = "ok";
          try {
            if (registration) {
              status = await wake(registration);
              return {
                device,
                notice,
                status,
                registration: status === "expired" ? registration : undefined,
              };
            }
            const u = new URL(subscription.endpoint);
            if (
              u.protocol !== "https:" ||
              u.port ||
              u.username ||
              u.password ||
              !/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[\w-]+\.notify\.windows\.com|([\w-]+\.)?push\.apple\.com)$/.test(
                u.hostname,
              )
            )
              throw { statusCode: 410 };
            await webpush.sendNotification(
              subscription,
              JSON.stringify({ notice, sid, renewal, preview }),
              { TTL: 86400, timeout: 12000 },
            );
          } catch (e) {
            status = [404, 410].includes(
              (e as { statusCode: number }).statusCode,
            )
              ? "gone"
              : "retry";
          }
          return { device, notice, status };
        },
      ),
    );
    await rpc(results);
    return Response.json({
      sent: results.filter((r) => r.status === "ok").length,
    });
  } catch {
    return new Response(null, { status: 403 });
  }
});
