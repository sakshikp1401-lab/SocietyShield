export async function signed(body: string, signature: string, secret: string) {
  if (!secret || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  return crypto.subtle.verify(
    "HMAC",
    key,
    Uint8Array.from(signature.match(/../g)!, (x) => parseInt(x, 16)),
    encoder.encode(body),
  );
}
export type Link = {
  id: string;
  reference_id: string;
  currency: string;
  amount: number;
  amount_paid: number;
  status: string;
  short_url: string;
};
export function classify(link: Link, bill: string) {
  if (
    !/^plink_[a-zA-Z0-9]+$/.test(link.id) ||
    link.currency !== "INR" ||
    link.reference_id.slice(0, 36) !== bill ||
    !/^[a-f0-9]{4}$/.test(link.reference_id.slice(36)) ||
    !Number.isSafeInteger(link.amount) ||
    link.amount <= 0
  )
    throw Error();
  if (link.status === "paid" && link.amount_paid === link.amount)
    return "settle";
  if (["expired", "cancelled"].includes(link.status) && link.amount_paid === 0)
    return "expired";
  if (
    link.status === "created" &&
    link.amount_paid === 0 &&
    /^https:\/\/(rzp\.io|rzp\.in|razorpay\.com)\//.test(link.short_url)
  )
    return "bind";
  throw Error();
}
