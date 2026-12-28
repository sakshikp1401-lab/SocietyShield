import { useState, useRef, useEffect } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { tr as t, useLanguage } from "./language";

type Visit = { arrival: string; departure: string | null };
type Worker = {
  id: string;
  label: string;
  job: string;
  status: string;
  flat: string;
  canRemove: boolean;
  visits: Visit[];
};
type Incident = {
  id: string;
  mine: boolean;
  assigned: boolean;
  name: string | null;
  category: string;
  place: string;
  created: string;
  taken: string | null;
  ended: string | null;
};
type Info = {
  flats?: { wing: string; unit: string; label: string }[];
  canRequest?: boolean;
  staff?: Worker[];
  contact?: { label: string; phone: string } | null;
  calls?: Incident[];
};
export type ServiceKind = "helpers" | "safety";
type Props = {
  db: SupabaseClient;
  sid: string;
  role: string;
  kind: ServiceKind;
};
export function ResidentServices({ db, sid, role, kind }: Props) {
  const lang = useLanguage(),
    date = (x: string) =>
      new Date(x).toLocaleString(lang + "-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
        timeStyle: "short",
      });
  const admin = role === "admin",
    guard = role === "guard",
    responder = admin || guard || role === "committee",
    sos = kind === "safety";
  const [off, disable] = useState(false);
  const [data, set] = useState<Info>(),
    [busy, wait] = useState(true),
    [msg, tell] = useState(""),
    [query, search] = useState(""),
    [inside, only] = useState(false);
  const lock = useRef(false);
  async function run(
    op = "list",
    fields: Record<string, unknown> = {},
    form?: HTMLFormElement,
    silent = false,
  ) {
    if (lock.current && silent) return;
    if (!silent) {
      wait(true);
      tell("");
    }
    const turn = ++sequence.current;
    lock.current = true;
    let saved = false;
    try {
      if (op !== "list") {
        const res = await db.rpc("resident_services", {
          sid,
          op,
          details: { kind, ...fields },
        });
        if (res.error) {
          tell(
            op === "raise"
              ? "SOS not confirmed. Refresh and seek help directly."
              : "Check the details and refresh before retrying.",
          );
          return;
        }
        form?.reset();
        saved = true;
      }
      const res = await db.rpc("resident_services", {
        sid,
        op: "list",
        details: { kind },
      });
      if (turn !== sequence.current) return;
      if (res.error) {
        if (guard && res.error.message === "Unavailable") disable(true);
        throw res.error;
      }
      set(res.data);
      if (saved)
        tell(
          op === "raise"
            ? "SOS recorded. Wait for acknowledgement only if safe."
            : "Saved",
        );
    } catch {
      if (turn === sequence.current) {
        set(undefined);
        tell(
          sos
            ? "Cannot confirm SOS status. Seek help directly."
            : "Action unavailable. Refresh and try again.",
        );
      }
    } finally {
      if (turn === sequence.current) {
        lock.current = false;
        wait(false);
      }
    }
  }
  const sequence = useRef(0);
  useEffect(() => {
    void run();
    if (off) return;
    const timer = setInterval(
      () => {
        if (!document.hidden) void run("list", {}, undefined, true);
      },
      sos ? 10000 : 30000,
    );
    return () => clearInterval(timer);
  }, [sid, kind, off]);
  const calls = data?.calls ?? [],
    active = calls.filter((c) => !c.ended);
  const staff =
    data?.staff?.filter(
      (x) =>
        (!inside || x.visits.some((v) => !v.departure)) &&
        [x.label, x.flat, t(x.job)]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    ) ?? [];
  const options = (items: string[]) =>
    items.map((x) => (
      <option key={x} value={x}>
        {t(x)}
      </option>
    ));
  if (off) return null;
  return (
    <article className="space-y-4">
      <div className="flex gap-3 justify-between items-center flex-wrap">
        <h3>{sos ? t("SOS & safety") : t("Domestic staff")}</h3>
        {sos && (
          <a className="font-bold underline text-red-800" href="tel:112">
            {t("Call 112")}
          </a>
        )}
        <button disabled={busy} onClick={() => run()}>
          {t("Refresh")}
        </button>
      </div>
      {sos && (
        <p>
          {t(
            "SOS alerts society responders only. Delivery is not guaranteed. For emergencies in India, call 112.",
          )}
        </p>
      )}
      {msg && <p role="status">{t(msg)}</p>}
      {data && (
        <fieldset disabled={busy} className="min-w-0 grid gap-4 p-0 border-0">
          {sos ? (
            <>
              {active.length > 0 && (
                <strong
                  className="rounded-lg bg-red-100 p-3 text-red-900"
                  role="alert"
                >
                  {t("Active SOS")} · {active.length}
                </strong>
              )}
              {!guard && !active.some((c) => c.mine) && (
                <form
                  className="grid gap-3 p-4 rounded-xl bg-red-50"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (
                      window.confirm(
                        t("Send your name and location to society responders?"),
                      )
                    )
                      void run(
                        "raise",
                        Object.fromEntries(new FormData(e.currentTarget)),
                        e.currentTarget,
                      );
                  }}
                >
                  <label>
                    {t("Emergency type")}
                    <select name="category">
                      {options([
                        "Medical emergency",
                        "Fire",
                        "Security emergency",
                        "Other",
                      ])}
                    </select>
                  </label>
                  <label>
                    {t("Where do you need help?")}
                    <input name="place" required maxLength={120} />
                  </label>
                  <button style={{ background: "#b42332", color: "white" }}>
                    {t("Send SOS")}
                  </button>
                </form>
              )}
              {calls.map((c) => (
                <div
                  className="rounded-xl border border-slate-200 p-4 space-y-2 break-words"
                  key={c.id}
                >
                  <strong>
                    {t(c.category)} · {c.place}
                  </strong>
                  <p>
                    {c.mine ? t("You") : c.name || t("Member")} ·{" "}
                    {date(c.created)} IST
                  </p>
                  <p>
                    {c.ended
                      ? t("SOS closed") + " · " + date(c.ended)
                      : c.taken
                        ? t("SOS acknowledged") + " · " + date(c.taken)
                        : t("Awaiting acknowledgement")}
                  </p>
                  {!c.ended && (
                    <div className="flex gap-2 flex-wrap">
                      {responder && !c.mine && !c.taken && (
                        <button onClick={() => run("take", { id: c.id })}>
                          {t("Acknowledge")}
                        </button>
                      )}
                      {(c.mine || admin || c.assigned) && (
                        <button
                          onClick={() => {
                            if (window.confirm(t("Close this SOS?")))
                              void run("close", { id: c.id });
                          }}
                        >
                          {t("Close SOS")}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {guard && !active.length && <p>{t("No active SOS")}</p>}
              {!guard && (
                <>
                  {data.contact && (
                    <a className="underline" href={"tel:" + data.contact.phone}>
                      {data.contact.label} · {data.contact.phone}
                    </a>
                  )}
                  <details>
                    <summary>{t("My emergency contact")}</summary>
                    <p>
                      {t("Only you can see this number. SOS does not call it.")}
                    </p>
                    <form
                      key={data.contact?.phone}
                      className="grid gap-3 py-3"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void run(
                          "contact",
                          Object.fromEntries(new FormData(e.currentTarget)),
                        );
                      }}
                    >
                      <label>
                        {t("Name")}
                        <input
                          name="label"
                          required
                          maxLength={60}
                          defaultValue={data.contact?.label}
                        />
                      </label>
                      <label>
                        {t("Phone")}
                        <input
                          name="phone"
                          type="tel"
                          required
                          pattern="[+]?[0-9]{7,15}"
                          defaultValue={data.contact?.phone}
                        />
                      </label>
                      <button>{t("Save")}</button>
                    </form>
                    {data.contact && (
                      <button
                        onClick={() => {
                          if (window.confirm(t("Remove contact?")))
                            void run("contact");
                        }}
                      >
                        {t("Remove contact")}
                      </button>
                    )}
                  </details>
                </>
              )}
            </>
          ) : (
            <>
              {(admin || data.canRequest) && (
                <details>
                  <summary>
                    {t(admin ? "Add staff" : "Request staff access")}
                  </summary>
                  <form
                    className="grid gap-3 py-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = Object.fromEntries(
                          new FormData(e.currentTarget),
                        ),
                        flat = data.flats?.[Number(f.flat)];
                      void run(
                        "add",
                        {
                          label: f.label,
                          job: f.job,
                          wing: flat?.wing,
                          unit: flat?.unit,
                        },
                        e.currentTarget,
                      );
                    }}
                  >
                    {admin && (
                      <label>
                        {t("Flat")}
                        <select required name="flat" defaultValue="">
                          <option value="">{t("Choose flat")}</option>
                          {data.flats?.map((f, i) => (
                            <option key={i} value={i}>
                              {f.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <label>
                      {t("Staff name")}
                      <input name="label" maxLength={80} required />
                    </label>
                    <label>
                      {t("Work type")}
                      <select name="job">
                        {options([
                          "Housekeeping",
                          "Cook",
                          "Driver",
                          "Caregiver",
                          "Other",
                        ])}
                      </select>
                    </label>
                    <button>{t("Submit")}</button>
                  </form>
                </details>
              )}
              <div className="flex gap-3 flex-wrap">
                <input
                  className="min-w-0 flex-1"
                  aria-label={t("Search")}
                  type="search"
                  placeholder={t("Search")}
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <button aria-pressed={inside} onClick={() => only(!inside)}>
                  {t(inside ? "Show all" : "On site only")}
                </button>
              </div>
              {!staff.length && <p>{t("No matching records")}</p>}
              {staff.map((x) => {
                const present = x.visits.some((v) => !v.departure);
                return (
                  <div
                    key={x.id}
                    className="space-y-3 rounded-xl border border-slate-200 p-4 break-words"
                  >
                    <strong>
                      {x.label} · {t(x.job)}
                    </strong>
                    <p>
                      {x.flat} · {t(present ? "On site" : x.status)}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {admin && x.status === "Pending" && (
                        <button onClick={() => run("approve", { id: x.id })}>
                          {t("Approve")}
                        </button>
                      )}
                      {(guard || admin) && x.status === "Approved" && (
                        <button
                          onClick={() =>
                            run(present ? "out" : "in", { id: x.id })
                          }
                        >
                          {t(present ? "Check out" : "Check in")}
                        </button>
                      )}
                      {!present && x.canRemove && (
                        <button
                          onClick={() => {
                            if (window.confirm(t("Remove assignment?")))
                              void run("remove", { id: x.id });
                          }}
                        >
                          {t("Remove assignment")}
                        </button>
                      )}
                    </div>
                    <details>
                      <summary>
                        {t("Attendance")} · {x.visits.length}
                      </summary>
                      {x.visits.map((v) => (
                        <p key={v.arrival}>
                          {date(v.arrival)} →{" "}
                          {v.departure ? date(v.departure) : t("On site")} IST
                        </p>
                      ))}
                    </details>
                  </div>
                );
              })}
            </>
          )}
        </fieldset>
      )}
    </article>
  );
}
