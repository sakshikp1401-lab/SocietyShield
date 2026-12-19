let output: MessagePort | undefined;
const installed = navigator.userAgent.includes("SocietyShield/1.1");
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
    }
  });
}
export function saveAndroidPdf(encoded: string) {
  if (!installed) return false;
  if (!output) throw new Error("PDF export unavailable");
  output.postMessage(encoded.replace(/\s/g, ""));
  return true;
}

