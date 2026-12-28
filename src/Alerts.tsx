import { isOperation } from "./Operations";
import { useEffect, useRef, useState } from "react";
import { Bell, X } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { publicPushKey } from "./pushKey";
import { useLanguage, tr } from "./language";
import { nativeAlerts } from "./androidPdf";
type Item = {
  kind?: string;
  id: string;
  title: string;
  seen: boolean;
  posted_by: string;
  posted_flat: string;
  expiry: string;
  translations: Record<string, { title: string }>;
};
type Box = { unread: number; enabled: boolean; items: Item[]; tags: string[] };
const android = /SocietyShield\/1\.[234]/.test(navigator.userAgent);
function device() {
  let id = localStorage.getItem("ss-installation");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("ss-installation", id);
  }
  return id;
}
export async function disconnectAlerts(db: SupabaseClient) {
  if (android) await nativeAlerts("off").catch(() => {});
  else if ("serviceWorker" in navigator) {
    const reg = await navigator.serviceWorker.getRegistration();
    await reg?.pushManager
      ?.getSubscription()
      .then((s) => s?.unsubscribe())
      .catch(() => {});
  }
  await db.rpc("alert_register", { installation: device() });
}
export function Alerts({ sid, db }: { sid: string; db: SupabaseClient }) {
  const lang = useLanguage(),
    t = (a: string, b: string, c: string) =>
      lang === "hi" ? b : lang === "mr" ? c : a;
  const modal = useRef<HTMLDialogElement>(null),
    [box, set] = useState<Box>(),
    [busy, wait] = useState(false),
    [error, say] = useState(false);
  const seq = useRef(0);
  async function load(args: object = {}) {
    const n = ++seq.current;
    const r = await db.rpc("alert_inbox", {
      sid,
      installation: device(),
      ...args,
    });
    if (seq.current === n) {
      if (r.error || !r.data?.items) say(true);
      else set(r.data);
    }
  }
  useEffect(() => {
    const u = new URLSearchParams(location.search),
      id = u.get("notice");
    void load(id && u.get("sid") === sid ? { opened: id } : {});
    const refresh = () => {
      if (!document.hidden) void load();
    };
    const timer = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [sid]);
  async function toggle() {
    wait(true);
    say(false);
    try {
      if (box?.enabled) await disconnectAlerts(db);
      else {
        let subscription: object = {};
        if (!android) {
          if (
            !("Notification" in window) ||
            !("PushManager" in window) ||
            (await Notification.requestPermission()) !== "granted"
          )
            throw Error();
          const reg = await navigator.serviceWorker.ready;
          const key = Uint8Array.from(
            atob(publicPushKey.replace(/-/g, "+").replace(/_/g, "/") + "="),
            (c) => c.charCodeAt(0),
          );
          subscription =
            (await reg.pushManager.getSubscription()) ??
            (await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: key,
            }));
        }
        const r = await db.rpc("alert_register", {
          installation: device(),
          transport: android ? "android" : "web",
          subscription,
        });
        if (r.error || !r.data) throw Error();
        if (android)
          try {
            await nativeAlerts(r.data);
          } catch {
            await db.rpc("alert_register", { installation: device() });
            throw Error();
          }
      }
      await load();
    } catch {
      say(true);
    } finally {
      wait(false);
    }
  }
  const title = t("Notifications", "सूचनाएँ", "सूचना"),
    renewal = t("Agreement renewal", "अनुबंध नवीनीकरण", "करार नूतनीकरण");
  return (
    <>
      <button
        className="ssBell"
        aria-label={title + " · " + (box?.unread || 0)}
        onClick={() => {
          modal.current?.showModal();
          void load();
        }}
      >
        <Bell size={20} />
        {!!box?.unread && <b>{box.unread}</b>}
      </button>
      <dialog ref={modal} className="alertPanel" aria-label={title}>
        <div className="flex items-center justify-between">
          <h2>{title}</h2>
          <button
            className="link"
            aria-label={tr("Close")}
            onClick={() => modal.current?.close()}
          >
            <X />
          </button>
        </div>
        <button disabled={!box || busy} onClick={toggle}>
          {box?.enabled
            ? t(
                "Turn off on this device",
                "इस डिवाइस पर बंद करें",
                "या उपकरणावर बंद करा",
              )
            : t(
                "Enable on this device",
                "इस डिवाइस पर चालू करें",
                "या उपकरणावर सुरू करा",
              )}
        </button>
        {navigator.userAgent.includes("SocietyShield/1.2") && (
          <p>
            {t(
              "Android checks periodically. Alerts can be delayed.",
              "Android समय-समय पर जाँचता है। देरी संभव है।",
              "Android नियमित तपासते. विलंब होऊ शकतो.",
            )}
          </p>
        )}
        {error && (
          <p role="alert">
            {t(
              "Check notification permissions, connection and app version.",
              "अनुमति, इंटरनेट और ऐप संस्करण जाँचें।",
              "परवानगी, इंटरनेट व ॲप आवृत्ती तपासा.",
            )}
          </p>
        )}
        <details>
          <summary>
            {t(
              "Categories for this society",
              "सोसाइटी की श्रेणियाँ",
              "सोसायटीच्या श्रेणी",
            )}
          </summary>
          {Object.entries({
            General: tr("General"),
            Celebration: tr("Birthday or celebration"),
            Event: tr("Community event"),
            Water: tr("Water supply"),
            MSEB: tr("MSEB electricity"),
            Renewal: renewal,
            Visitors: tr("Visitors"),
            Staff: tr("Domestic staff"),
            Safety: tr("SOS & safety"),
            Bills: tr("Bills"),
            Parking: tr("Parking"),
            Complaints: t(
              "Complaints & requests",
              "शिकायतें और अनुरोध",
              "तक्रारी व विनंत्या",
            ),
            Chat: t("Community chat", "सामुदायिक चैट", "समुदाय गप्पा"),
          }).map(([key, label]) => (
            <label key={key}>
              <input
                type="checkbox"
                disabled={busy || !box}
                checked={!!box?.tags.includes(key)}
                onChange={async (e) => {
                  if (!box) return;
                  wait(true);
                  await load({
                    tags: e.target.checked
                      ? [...box.tags, key]
                      : box.tags.filter((v) => v !== key),
                  });
                  wait(false);
                }}
              />
              {label}
            </label>
          ))}
        </details>
        {!!box?.unread && (
          <button className="link" onClick={() => load({ clear_all: true })}>
            {t("Mark all read", "सभी पढ़े गए", "सर्व वाचले")}
          </button>
        )}
        {box && !box.items.length && (
          <p>
            {t(
              "No notifications yet",
              "अभी कोई सूचना नहीं",
              "अद्याप सूचना नाहीत",
            )}
          </p>
        )}
        {box?.items.map((item) => (
          <a
            key={item.id}
            className={item.seen ? "" : "fresh"}
            href={
              "?page=" +
              (item.expiry || item.kind === "agreement"
                ? "profile"
                : ["chat", "reply", "poll"].includes(item.kind || "")
                  ? "chat"
                  : item.kind === "helpers" ||
                      item.kind === "safety" ||
                      isOperation(item.kind)
                    ? item.kind
                    : item.kind === "parking"
                      ? "parking"
                      : item.kind === "complaint"
                        ? "complaints"
                        : "announcements") +
              "&sid=" +
              sid +
              "&notice=" +
              item.id +
              (item.kind === "agreement"
                ? "#agreements"
                : item.expiry
                  ? "#rental"
                  : "#n-" + item.id)
            }
          >
            {item.expiry
              ? renewal + " · " + item.expiry
              : item.kind === "helpers" ||
                  item.kind === "safety" ||
                  isOperation(item.kind) ||
                  item.kind === "parking"
                ? item.title
                    .split(" · ")
                    .map((x) => tr(x))
                    .join(" · ")
                : item.translations?.[lang]?.title || item.title}
            <small>
              {[item.posted_by, item.posted_flat].filter(Boolean).join(" · ")}
            </small>
          </a>
        ))}
      </dialog>
    </>
  );
}
