import { useEffect, useState, type FormEvent } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { tr as t, useLanguage } from "./language";
type Team = {
  id: string;
  label: string;
  email: string;
  active: boolean;
  expires: string;
};
type Item = {
  id: string;
  kind: string;
  label: string;
  flat: string;
  created: string;
  result: string | null;
  expires: string | null;
  code: string | null;
  atHome: boolean;
};
type Desk = { resident: boolean; team: Team[]; items: Item[] };
export function GuardClaim({ db }: { db: SupabaseClient }) {
  const [msg, tell] = useState("");
  return (
    <details>
      <summary>{t("Activate guard account")}</summary>
      <form
        className="grid gap-3 p-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const token = String(
            new FormData(e.currentTarget).get("token"),
          ).trim();
          const { error } = await db.rpc("guard_desk", {
            op: "claim",
            details: { token },
          });
          if (error) tell("Check your code and dedicated email account.");
          else location.reload();
        }}
      >
        <label>
          {t("Guard activation code")}
          <input name="token" required autoComplete="off" />
        </label>
        <button>{t("Activate guard account")}</button>
        <p role="status">{t(msg)}</p>
      </form>
    </details>
  );
}
export function GateTools({
  db,
  sid,
  role,
  flats,
  refresh,
}: {
  db: SupabaseClient;
  sid: string;
  role: string;
  flats: { wing: string; unit: string; label: string }[];
  refresh: () => void;
}) {
  const lang = useLanguage(),
    date = (s: string) =>
      new Date(s).toLocaleString(lang + "-IN", { timeZone: "Asia/Kolkata" });
  const [desk, set] = useState<Desk>(),
    [msg, tell] = useState(""),
    [busy, wait] = useState(false),
    [token, issue] = useState(""),
    [code, enter] = useState(""),
    [guest, check] = useState<{ visitor: string; flat: string }>();
  const staff = ["admin", "committee", "guard"].includes(role);
  async function run(
    op: string,
    details: Record<string, unknown> = {},
    form?: HTMLFormElement,
  ) {
    wait(true);
    tell("");
    try {
      if (op !== "list") {
        const { data, error } = await db.rpc("guard_desk", {
          op,
          sid,
          details,
        });
        if (error) {
          tell("Action unavailable. Refresh and try again.");
          check(undefined);
          return;
        }
        if (op === "check") {
          check(data);
          return;
        }
        if (op === "admit") {
          enter("");
          check(undefined);
          refresh();
        }
        if (op === "invite") issue(data);
        if (op === "revoke") issue("");
        form?.reset();
        tell("Saved");
      }
      const { data, error } = await db.rpc("guard_desk", { op: "list", sid });
      if (error) throw error;
      set(data);
    } catch {
      set(undefined);
      tell("Action unavailable. Refresh and try again.");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void run("list");
  }, [sid]);
  function submit(op: string) {
    return (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.currentTarget)),
        f = flats[Number(d.flat)];
      if (
        op === "alert" &&
        !window.confirm(t("Send an emergency alert to the society?"))
      )
        return;
      void run(
        op,
        { ...d, ...(f ? { wing: f.wing, unit: f.unit } : {}) },
        e.currentTarget,
      );
    };
  }
  async function scan(file: File) {
    wait(true);
    tell("");
    check(undefined);
    enter("");
    try {
      const { default: decode } = await import("jsqr");
      const image = await createImageBitmap(file);
      const canvas = document.createElement("canvas"),
        scale = Math.min(1, 1440 / Math.max(image.width, image.height));
      canvas.width = image.width * scale;
      canvas.height = image.height * scale;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      image.close();
      const raw = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const qr = decode(raw.data, raw.width, raw.height);
      if (!qr || !/^[\da-f-]{36}$/i.test(qr.data)) throw Error();
      enter(qr.data);
      await run("check", { code: qr.data });
    } catch {
      tell("Cannot read QR. Enter the pass code.");
    } finally {
      wait(false);
    }
  }
  const label = (name: string) => (
    <label>
      {t(name)}
      <input required name="label" maxLength={64} />
    </label>
  );
  const parcels = desk?.items.filter((x) => x.kind === "parcel") || [];
  return (
    <fieldset
      disabled={busy}
      className="min-w-0 space-y-3 rounded-xl bg-slate-50 p-4"
    >
      <div className="flex flex-wrap justify-between gap-2 items-center">
        <strong>{t("Gate desk")}</strong>
        <button onClick={() => run("list")}>{t("Refresh desk")}</button>
      </div>
      <p role="status">{t(msg)}</p>
      {desk && (
        <>
          {role === "admin" && (
            <details>
              <summary>{t("Security guards")}</summary>
              <form className="grid gap-2 py-3" onSubmit={submit("invite")}>
                {label("Guard name")}
                <label>
                  {t("Email address")}
                  <input type="email" name="email" required />
                </label>
                <button>{t("Create activation code")}</button>
              </form>
              {token && (
                <div className="break-all">
                  <p>
                    {t("Share privately with this guard. Valid for 24 hours.")}
                  </p>
                  <code>{token}</code>
                  <button onClick={() => issue("")}>{t("Close")}</button>
                </div>
              )}
              {desk.team.map((g) => (
                <div key={g.id} className="border-t py-3 break-words">
                  {g.label} · {g.email} ·{" "}
                  {g.active ? t("Active") : date(g.expires)}{" "}
                  <button
                    onClick={() => {
                      if (window.confirm(t("Revoke guard access?")))
                        void run("revoke", { id: g.id });
                    }}
                  >
                    {t("Revoke")}
                  </button>
                </div>
              ))}
            </details>
          )}
          {desk.resident && (
            <details>
              <summary>{t("Visitor pass")}</summary>
              <form className="grid gap-2 py-3" onSubmit={submit("pass")}>
                {label("Visitor name")}
                <button>{t("Create 24-hour pass")}</button>
              </form>
              {desk.items
                .filter((x) => x.kind === "pass")
                .map((x) => (
                  <div
                    className="border-t py-3 space-y-2 break-words"
                    key={x.id}
                  >
                    <strong>
                      {x.label} · {x.flat}
                    </strong>
                    {x.code && x.expires ? (
                      <>
                        <p>
                          {t("Valid once until")} {date(x.expires)} IST
                        </p>
                        <QRCodeSVG value={x.code} size={190} marginSize={4} />
                        <code className="block break-all">{x.code}</code>
                        <button onClick={() => run("cancel", { id: x.id })}>
                          {t("Cancel")}
                        </button>
                      </>
                    ) : (
                      t(x.result || "Expired")
                    )}
                  </div>
                ))}
            </details>
          )}
          {staff && (
            <details>
              <summary>{t("Verify visitor pass")}</summary>
              <div className="grid gap-3 py-3">
                <label>
                  {t("Scan QR photo")}
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) void scan(file);
                    }}
                  />
                </label>
                <label>
                  {t("Pass code")}
                  <input
                    value={code}
                    onChange={(e) => {
                      enter(e.target.value.trim());
                      check(undefined);
                    }}
                  />
                </label>
                <button disabled={!code} onClick={() => run("check", { code })}>
                  {t("Check pass")}
                </button>
                {guest && (
                  <>
                    <strong>
                      {guest.visitor} · {guest.flat}
                    </strong>
                    <button onClick={() => run("admit", { code })}>
                      {t("Admit visitor")}
                    </button>
                  </>
                )}
              </div>
            </details>
          )}
          <details>
            <summary>
              {t("Parcels")} · {parcels.filter((x) => !x.result).length}
            </summary>
            {staff && (
              <form className="grid gap-2 py-3" onSubmit={submit("parcel")}>
                <select
                  name="flat"
                  aria-label={t("Flat")}
                  required
                  defaultValue=""
                >
                  <option value="">{t("Choose flat")}</option>
                  {flats.map((f, i) => (
                    <option value={i} key={i}>
                      {f.label}
                    </option>
                  ))}
                </select>
                {label("Courier or parcel label")}
                <button>{t("Log parcel")}</button>
              </form>
            )}
            {parcels.map((x) => (
              <div className="py-2 border-t" key={x.id}>
                {x.flat} · {x.label} · {date(x.created)}{" "}
                {x.result ? (
                  t(x.result)
                ) : x.atHome ? (
                  <button onClick={() => run("collect", { id: x.id })}>
                    {t("Confirm collection")}
                  </button>
                ) : (
                  t("Pending")
                )}
              </div>
            ))}
          </details>
          <details>
            <summary>{t("Emergency alerts")}</summary>
            {staff && (
              <form className="grid gap-2 py-3" onSubmit={submit("alert")}>
                <select name="label" aria-label={t("Emergency alerts")}>
                  {["Fire", "Medical emergency", "Security emergency"].map(
                    (x) => (
                      <option value={x} key={x}>
                        {t(x)}
                      </option>
                    ),
                  )}
                </select>
                <p>
                  {t(
                    "Reaches members with visitor alerts enabled. Does not contact emergency services.",
                  )}
                </p>
                <button style={{ background: "#993333" }}>
                  {t("Send alert")}
                </button>
              </form>
            )}
            {desk.items
              .filter((x) => x.kind === "alert")
              .map((x) => (
                <p key={x.id}>
                  {t(x.label)} · {date(x.created)}
                </p>
              ))}
          </details>
        </>
      )}
    </fieldset>
  );
}
