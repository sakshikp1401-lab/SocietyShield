// No response caching. Only handle failed navigations within the app.
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.mode !== "navigate" ||
    !url.href.startsWith(self.registration.scope)
  )
    return;
  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response(
          '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><title>SocietyShield</title><body style="background:#082540;color:white;font:18px system-ui;padding:10%"><h1>SocietyShield</h1><p>Connect to the internet to open your society.</p><button style="font:inherit;padding:12px" onclick="location.reload()">Try again</button>',
          {
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-store",
            },
          },
        ),
    ),
  );
});

self.addEventListener("install", (e) => e.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  const { sid, notice, renewal, preview: p = {} } = e.data.json();
  const chat = ["chat", "reply", "poll"].includes(p.kind),
    agreement = p.kind === "agreement";
  const label =
    {
      gate: "Visitors",
      billing: "Maintenance bills",
      events: "Events",
      outages: "Power outages",
      helpers: "Domestic staff",
      safety: "SOS & safety",
      parking: "Parking",
      complaint: "Complaints & requests",
      chat: "Community chat",
      reply: "Chat reply",
      poll: "New poll",
      agreement: "Rental agreement",
      renewal: "Agreement renewal",
    }[p.kind] || "Announcement";
  const title = (p.society || "SocietyShield") + " · " + label;
  const body = [p.sender, p.summary, chat ? null : p.snippet]
    .filter(Boolean)
    .join(" · ");
  const url = new URL(self.registration.scope);
  url.searchParams.set(
    "page",
    ["gate", "billing", "events", "outages", "helpers", "safety"].includes(
      p.kind,
    )
      ? p.kind
      : p.kind === "parking"
        ? "parking"
        : p.kind === "complaint"
          ? "complaints"
          : chat
            ? "chat"
            : agreement || renewal
              ? "profile"
              : "announcements",
  );
  url.searchParams.set("sid", sid);
  url.searchParams.set("notice", notice);
  url.hash = agreement ? "agreements" : renewal ? "rental" : "n-" + notice;
  e.waitUntil(
    self.registration.showNotification(title, {
      body: body || label,
      tag: notice,
      icon: new URL("icon-192.png", self.registration.scope).href,
      data: url.href,
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  if (e.notification.data?.startsWith(self.registration.scope))
    e.waitUntil(self.clients.openWindow(e.notification.data));
});
