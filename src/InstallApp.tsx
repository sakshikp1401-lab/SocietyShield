import { tr } from "./language";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { Download, Smartphone, X } from "lucide-react";

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
let pending: InstallEvent | undefined;
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  pending = event as InstallEvent;
  window.dispatchEvent(new Event("ss-install-ready"));
});
window.addEventListener("appinstalled", () => {
  pending = undefined;
});

export function InstallApp() {
  const modal = useRef<HTMLDialogElement>(null);
  const [available, setAvailable] = useState(Boolean(pending));
  const [installed, setInstalled] = useState(
    () =>
      window.matchMedia?.("(display-mode: standalone)").matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone),
  );
  useEffect(() => {
    if (
      new URLSearchParams(location.search).get("download") === "1" &&
      !modal.current?.open
    )
      modal.current?.showModal();
    const ready = () => setAvailable(Boolean(pending));
    const done = () => {
      modal.current?.close();
      setInstalled(true);
    };
    window.addEventListener("ss-install-ready", ready);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("ss-install-ready", ready);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  if (
    (installed || navigator.userAgent.includes("SocietyShield/1.")) &&
    !new URLSearchParams(location.search).has("download")
  )
    return null;
  return (
    <>
      <button
        className="installLaunch"
        onClick={() => modal.current?.showModal()}
        aria-haspopup="dialog"
      >
        <Download size={17} />
        {tr("Get the app")}
      </button>
      {createPortal(
        <dialog
          className="serviceDialog installSheet"
          ref={modal}
          aria-labelledby="installTitle"
          onClick={(event) => {
            if (event.target === modal.current) modal.current.close();
          }}
        >
          <div>
            <div className="flex items-center justify-between">
              <Smartphone className="serviceIcon" />
              <button
                aria-label={tr("Close install options")}
                onClick={() => modal.current?.close()}
              >
                <X size={20} />
              </button>
            </div>
            <h2 id="installTitle">{tr("Install SocietyShield")}</h2>
            <p>
              {tr(
                "Use your existing account. Both options need an internet connection.",
              )}
            </p>
            <h3>{tr("Android app")}</h3>
            <p>
              {tr(
                "For Android 8 or later. Opens in its own window. Sign in once after upgrading.",
              )}
            </p>
            <a
              className="cta"
              href="https://github.com/sakshikp1401-lab/SocietyShield/releases/download/android-v1.4/SocietyShield.apk"
            >
              <Download size={17} />
              {tr("Download Android APK")}
            </a>
            <hr />
            <h3>{tr("Install from your browser")}</h3>
            <p>
              {tr(
                "On iPhone or iPad, open this site in Safari, tap Share and choose Add to Home Screen. On Android or desktop, look for Install app in your browser menu.",
              )}
            </p>
            {available && (
              <button
                className="browserInstall"
                onClick={async () => {
                  const event = pending;
                  if (!event) return;
                  pending = undefined;
                  setAvailable(false);
                  try {
                    await event.prompt();
                    if ((await event.userChoice).outcome === "accepted")
                      modal.current?.close();
                  } catch {
                    setAvailable(false);
                  }
                }}
              >
                {tr("Install web app")}
              </button>
            )}
          </div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
