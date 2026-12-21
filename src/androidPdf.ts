let output: MessagePort | undefined;
const installed = navigator.userAgent.includes("SocietyShield/1.");
if (installed) {
  window.addEventListener("message", (event) => {
    if (
      event.source === null &&
      (event.origin === "" || event.origin === "null") &&
      event.data === "societyshield-pdf" &&
      event.ports.length === 1
    ) {
      output?.close();
      output = event.ports[0];
      output.onmessage = (e) =>
        window.dispatchEvent(
          new CustomEvent("ss-permission", { detail: e.data }),
        );
    }
  });
}
export function saveAndroidPdf(encoded: string) {
  if (!installed) return false;
  if (!output) throw new Error("PDF export unavailable");
  output.postMessage(encoded.replace(/\s/g, ""));
  return true;
}

export function nativeAlerts(token: string) {
  return new Promise<void>((resolve, reject) => {
    if (!output) {
      reject();
      return;
    }
    const done = (e: Event) => {
      clearTimeout(timer);
      (e as CustomEvent).detail === "ok" ? resolve() : reject();
    };
    const timer = setTimeout(() => {
      window.removeEventListener("ss-permission", done);
      reject();
    }, 60000);
    window.addEventListener("ss-permission", done, { once: true });
    output.postMessage("alerts:" + token);
  });
}
