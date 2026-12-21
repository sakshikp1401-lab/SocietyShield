import { importPKCS8, SignJWT } from "npm:jose@6.1.0";

const project = "societyshield-webapp";
const oauth = "https://oauth2.googleapis.com/token";
let credentials: Promise<string> | undefined;
let expires = 0;

async function authorize(): Promise<string> {
  const sender = JSON.parse(atob(Deno.env.get("SS_FCM_SENDER") ?? ""));
  if (
    sender.project_id !== project ||
    sender.client_email !==
      "societyshield-push@" + project + ".iam.gserviceaccount.com"
  )
    throw Error("Unexpected messaging identity");
  const key = await importPKCS8(sender.private_key, "RS256");
  const assertion = await new SignJWT({
    scope: "https://www.googleapis.com/auth/firebase.messaging",
  })
    .setProtectedHeader({ alg: "RS256", kid: sender.private_key_id })
    .setIssuer(sender.client_email)
    .setAudience(oauth)
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(key);
  const response = await fetch(oauth, {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  if (!response.ok) throw Error("Sender authorization failed");
  const result = await response.json();
  if (!result.access_token) throw Error("Sender unavailable");
  return result.access_token;
}

// FCM is a wake-up only. Device fetch checks the current installation and unread state.
export async function wake(token?: string) {
  if (!credentials || expires < Date.now()) {
    expires = Date.now() + 3000000;
    credentials = authorize().catch((e) => {
      credentials = undefined;
      throw e;
    });
  }
  const response = await fetch(
    "https://fcm.googleapis.com/v1/projects/" + project + "/messages:send",
    {
      method: "POST",
      signal: AbortSignal.timeout(10000),
      headers: {
        authorization: "Bearer " + (await credentials),
        "content-type": "application/json",
      },
      body: JSON.stringify({
        validate_only: !token,
        message: {
          ...(token ? { token } : { topic: "ss-config-check" }),
          data: { sync: "alerts" },
          android: {
            priority: "HIGH",
            collapse_key: "society-alerts",
            ttl: "86400s",
            restricted_package_name: "in.societyshield.resident",
          },
        },
      }),
    },
  );
  if (response.status === 401) credentials = undefined;
  const result = await response.json();
  if (response.ok) return "ok";
  if (
    result.error?.details?.some(
      (e: { errorCode: string }) => e.errorCode === "UNREGISTERED",
    )
  )
    return "expired";
  return "retry";
}
