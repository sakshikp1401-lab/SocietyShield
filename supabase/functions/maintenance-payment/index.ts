import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { classify, signed, type Link } from "./verify.ts";
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const send = (status: number, data: object = {}) =>
  Response.json(data, { status, headers });
const env = (key: string) => Deno.env.get(key) || "";
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return send(405);
  const sid = env("SS_MERCHANT_SID"),
    key = env("SS_RZP_KEY"),
    secret = env("SS_RZP_SECRET"),
    hook = env("SS_RZP_WEBHOOK");
  if (!sid || !key || !secret || !hook) return send(503);
  const url = env("SUPABASE_URL");
  const server = createClient(url, env("SUPABASE_SERVICE_ROLE_KEY"));
  async function gateway(path: string, body?: object) {
    const result = await fetch(
      "https://api.razorpay.com/v1/payment_links" + path,
      {
        headers: {
          Authorization: "Basic " + btoa(key + ":" + secret),
          "Content-Type": "application/json",
        },
        method: body ? "POST" : "GET",
        body: body ? JSON.stringify(body) : undefined,
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      },
    );
    if (!result.ok) throw Error();
    return (await result.json()) as Link;
  }
  try {
    let link: Link, bill: string;
    const signature = req.headers.get("x-razorpay-signature");
    if (signature !== null) {
      const raw = await req.text();
      if (!(await signed(raw, signature, hook))) return send(401);
      const event = JSON.parse(raw);
      if (
        ![
          "payment_link.paid",
          "payment_link.cancelled",
          "payment_link.expired",
        ].includes(event.event)
      )
        return send(200);
      const id = event.payload.payment_link.entity.id;
      if (!/^plink_[a-zA-Z0-9]+$/.test(id)) return send(400);
      link = await gateway("/" + id);
      if (link.id !== id) return send(400);
      bill = link.reference_id.slice(0, 36);
    } else {
      const auth = req.headers.get("authorization");
      if (!auth) return send(401);
      const client = createClient(url, env("SUPABASE_ANON_KEY"), {
        global: { headers: { Authorization: auth } },
      });
      const {
        data: { user },
      } = await client.auth.getUser();
      if (!user) return send(401);
      const input = await req.json();
      bill = input.bill;
      if (
        input.sid !== sid ||
        !bill ||
        !(await client.rpc("payment_access", { sid, bill_id: bill })).data
      )
        return send(403);
      const { data, error } = await server.rpc("provider_payment", {
        sid,
        bill_id: bill,
        op: "reserve",
        person_id: user.id,
      });
      if (error || !data) return send(409);
      if (!data.fresh && !data.link) return send(409);
      link = data.link
        ? await gateway("/" + data.link)
        : await gateway("", {
            amount: data.amount,
            currency: "INR",
            reference_id: bill + crypto.randomUUID().slice(0, 4),
            accept_partial: false,
            description: "Society maintenance",
            expire_by: Math.floor(Date.now() / 1000) + 3600,
          });
    }
    const op = classify(link, bill);
    if (signature !== null && op === "bind") return send(409);
    const { error } = await server.rpc("provider_payment", {
      sid,
      bill_id: bill,
      op,
      link_id: link.id,
      paise: link.amount,
    });
    if (error) return send(409);
    return send(200, op === "bind" ? { url: link.short_url } : { op });
  } catch {
    return send(502);
  }
});
