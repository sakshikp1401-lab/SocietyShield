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
  if (installed) return null;
  return (
    <>
      <button
        className="installLaunch"
        onClick={() => modal.current?.showModal()}
        aria-haspopup="dialog"
      >
        <Download size={17} />
        Get the app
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
                aria-label="Close install options"
                onClick={() => modal.current?.close()}
              >
                <X size={20} />
              </button>
            </div>
            <h2 id="installTitle">Install SocietyShield</h2>
            <p>
              Use your existing account. Both options need an internet
              connection.
            </p>
            <h3>Android app</h3>
            <p>
              For Android 8 or later. Opens SocietyShield in a browser tab with
              shortcuts to Announcements and Documents.
            </p>
            <a
              className="cta"
              href="https://github.com/sakshikp1401-lab/SocietyShield/releases/download/android-v1.0/SocietyShield.apk"
            >
              <Download size={17} />
              Download Android APK
            </a>
            <hr />
            <h3>Install from your browser</h3>
            <p>
              On iPhone or iPad, open this site in Safari, tap Share and choose
              Add to Home Screen. On Android or desktop, look for Install app in
              your browser menu.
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
                Install web app
              </button>
            )}
          </div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
