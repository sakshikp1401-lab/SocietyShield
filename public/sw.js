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
