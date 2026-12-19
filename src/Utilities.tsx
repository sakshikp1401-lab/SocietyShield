import { tr } from "./language";
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
type Reading = {
  kind: "water" | "power";
  level_percent: number | null;
  state: string;
  observed_at: string;
};
type Alert = { id: string; message: string; observed_at: string };
const stamp = (s: string) =>
  new Date(s).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) + " IST";
export function Utilities({
  db,
  sid,
  user,
  water,
}: {
  db: SupabaseClient;
  sid: string;
  user: string;
  water: boolean;
}) {
  const [values, show] = useState<Reading[]>([]),
    [alerts, list] = useState<Alert[]>([]),
    [error, say] = useState("");
  const pref = "utility-alerts:" + user + ":" + sid;
  const supported =
    typeof Notification !== "undefined" && window.isSecureContext;
  const [enabled, set] = useState(() => {
    try {
      return (
        supported &&
        Notification.permission === "granted" &&
        localStorage.getItem(pref) === "yes"
      );
    } catch {
      return false;
    }
  });
  async function toggle() {
    try {
      if (!enabled && (await Notification.requestPermission()) !== "granted") {
        say(
          "Browser notifications are unavailable. Updates still appear here.",
        );
        return;
      }
      localStorage.setItem(pref, enabled ? "no" : "yes");
      set(!enabled);
      say("");
    } catch {
      say("Use in-app alerts on this device.");
    }
  }
  const [offline, warn] = useState(false);
  useEffect(() => {
    let alive = true,
      loading = false,
      seen: Set<string> | undefined;
    async function refresh() {
      if (loading) return;
      loading = true;
      try {
        const [r, a] = await Promise.all([
          db
            .from("utility_state")
            .select("kind,level_percent,state,observed_at")
            .eq("society_id", sid),
          db
            .from("utility_alerts")
            .select("id,message,observed_at")
            .eq("society_id", sid)
            .order("observed_at", { ascending: false })
            .limit(8),
        ]);
        if (!alive) return;
        if (r.error || a.error) {
          warn(true);
          return;
        }
        warn(false);
        show(r.data ?? []);
        const entries = a.data ?? [];
        list(entries);
        const latest = entries.find((x) => !seen?.has(x.id));
        if (
          seen &&
          enabled &&
          latest &&
          Notification.permission === "granted"
        ) {
          try {
            new Notification("SocietyShield · Utility update", {
              body: latest.message,
              tag: "utility:" + sid,
            });
          } catch {
            say("Browser alerts unavailable. See updates below.");
          }
        }
        seen = new Set(entries.map((x) => x.id));
      } catch {
        if (alive) warn(true);
      } finally {
        loading = false;
      }
    }
    void refresh();
    const timer = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [db, sid, enabled]);
  const tank = values.find((v) => v.kind === "water"),
    grid = values.find((v) => v.kind === "power");
  return (
    <section>
      <p>{tr("Society staff can post supply schedules in Announcements.")}</p>
      {offline && (
        <p role="alert">
          {tr("Couldn’t refresh readings. Check the time of the last update.")}
        </p>
      )}
      <div aria-live="polite">
        {water ? (
          tank ? (
            <p>
              {tr("Water tank ·")} {tank.level_percent}% · {tank.state}{" "}
              <progress
                className="block w-full"
                max={100}
                value={tank.level_percent ?? 0}
              />
              {stamp(tank.observed_at)}
              {Date.now() - Date.parse(tank.observed_at) > 900000
                ? tr("· Reading overdue")
                : ""}
            </p>
          ) : (
            <p>{tr("Awaiting the first tank reading.")}</p>
          )
        ) : (
          <p>{tr("Water sensor monitoring is off.")}</p>
        )}
        <p>
          {grid
            ? tr("Last electricity update ·") +
              " " +
              grid.state +
              " · " +
              stamp(grid.observed_at)
            : tr("No automatic electricity update received.")}
        </p>
        {alerts.length > 0 && (
          <details open>
            <summary>{tr("Recent alerts")}</summary>
            {alerts.map((a) => (
              <p key={a.id}>
                {a.message}
                <br />
                <time className="text-xs">{stamp(a.observed_at)}</time>
              </p>
            ))}
          </details>
        )}
      </div>
      <a
        className="underline"
        href="https://pro.mahadiscom.in/Outage/outage-dashboard"
        target="_blank"
        rel="noreferrer"
      >
        {tr("MSEDCL outage dashboard ↗")}
      </a>
      {supported && (
        <button className="link" onClick={toggle}>
          {enabled
            ? tr("Turn off browser alerts")
            : tr("Enable alerts while open")}
        </button>
      )}
      {error && <p>{error}</p>}
    </section>
  );
}
