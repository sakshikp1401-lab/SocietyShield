import { GateTools } from "./GateTools";
import { useState, useEffect, useRef } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { tr as t, useLanguage } from "./language";

const modules = {
  gate: ["Request entry", "Visitor name", "Purpose of visit"],
  billing: ["Issue bill", "Billing period", "Charge details"],
  events: ["Schedule meeting or event", "Title", "Venue and agenda"],
  outages: ["Report outage", "Affected area", "Power update"],
};
type Kind = keyof typeof modules;
export function isOperation(x: unknown): x is Kind {
  return typeof x === "string" && Object.hasOwn(modules, x);
}
type RecordItem = {
  id: string;
  title: string;
  note: string;
  flat: string | null;
  status: string;
  amount: number | null;
  due: string | null;
  receipt: string | null;
  created: string;
  starts: string | null;
  ends: string | null;
  canApprove: boolean;
  answer: string | null;
  counts: Record<string, number> | null;
  history: { name: string | null; time: string; action: string }[];
};
type Result = {
  flats: { wing: string; unit: string; label: string }[];
  items: RecordItem[];
};
const replies = ["Yes", "Maybe", "No"];
export function Operations({
  db,
  sid,
  role,
  kind,
}: {
  db: SupabaseClient;
  sid: string;
  role: string;
  kind: Kind;
}) {
  const lang = useLanguage(),
    gate = kind === "gate",
    bill = kind === "billing",
    event = kind === "events",
    power = kind === "outages",
    staff = role === "admin" || (!bill && role === "committee");
  const [data, set] = useState<Result>(),
    [busy, wait] = useState(true),
    [msg, tell] = useState(""),
    [form, open] = useState(false),
    [query, search] = useState(""),
    [active, toggle] = useState(false);
  const [create, title, note] = modules[kind],
    lock = useRef(false);
  const date = (s: string) =>
    new Date(s).toLocaleString(lang + "-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "medium",
      timeStyle: "short",
    });
  const money = (n: number) =>
    n.toLocaleString(lang + "-IN", { style: "currency", currency: "INR" });
  const [online, enable] = useState(false);
  useEffect(() => {
    if (bill)
      void db
        .rpc("payment_access", { sid })
        .then(({ data }) => enable(data === true));
  }, [sid, bill]);
  async function pay(id: string) {
    wait(true);
    try {
      const { data, error } = await db.functions.invoke("maintenance-payment", {
        body: { sid, bill: id },
      });
      if (error) throw error;
      if (
        data?.url &&
        /^https:\/\/(rzp\.io|rzp\.in|razorpay\.com)\//.test(data.url)
      ) {
        window.location.assign(data.url);
        return;
      }
      await run();
    } catch {
      tell("Payment unavailable. Check your bill before retrying.");
    } finally {
      wait(false);
    }
  }
  const today = new Date().toLocaleDateString("sv-SE", {
    timeZone: "Asia/Kolkata",
  });
  async function run(
    op = "list",
    details: Record<string, unknown> = {},
    silent = false,
  ) {
    if (lock.current) return;
    lock.current = true;
    if (!silent) {
      wait(true);
      tell("");
    }
    let saved = false;
    try {
      if (op !== "list") {
        const mutation = await db.rpc("society_ops", {
          sid,
          op,
          details: { ...details, kind },
        });
        if (mutation.error) {
          tell(
            mutation.error.code === "23505"
              ? "Duplicate bill"
              : "Check the details and refresh before retrying.",
          );
          return;
        }
        saved = true;
        if (op === "create") {
          open(false);
          search("");
          toggle(false);
        }
      }
      const result = await db.rpc("society_ops", {
        sid,
        op: "list",
        details: { kind },
      });
      if (result.error) throw result.error;
      set(result.data);
      if (saved) tell("Saved");
    } catch {
      set(undefined);
      tell(
        saved
          ? "Saved. Refresh to see changes."
          : "Unable to complete request. Check access and try again.",
      );
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  useEffect(() => {
    void run();
    const timer = setInterval(
      () => {
        if (!document.hidden) void run("list", {}, true);
      },
      gate ? 15000 : 60000,
    );
    return () => clearInterval(timer);
  }, [sid, kind]);
  const pending = (x: RecordItem) =>
    !(
      gate &&
      ["Pending", "Approved"].includes(x.status) &&
      Date.parse(x.created) + 1800000 <= Date.now()
    ) &&
    [
      "Pending",
      "Approved",
      "Entered",
      "Unpaid",
      "Reported",
      "Scheduled",
    ].includes(x.status) &&
    (!event || Date.parse(x.starts!) > Date.now());
  const items =
    data?.items.filter(
      (x) =>
        (!active || pending(x)) &&
        [x.title, x.flat, x.note, x.receipt, t(x.status)]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase().trim()),
    ) || [];
  const total =
    data?.items
      .filter((x) => x.status === "Unpaid")
      .reduce((sum, x) => sum + Math.round((x.amount || 0) * 100), 0) || 0;
  return (
    <article className="space-y-4">
      <div className="flex flex-wrap gap-3 items-center justify-between">
        {staff && data && (
          <button onClick={() => open(!form)} disabled={busy}>
            {t(form ? "Close" : create)}
          </button>
        )}
        <button disabled={busy} onClick={() => run()}>
          {t("Refresh")}
        </button>
      </div>
      {gate && data && (
        <GateTools
          db={db}
          sid={sid}
          role={role}
          flats={data.flats}
          refresh={() => void run()}
        />
      )}
      {gate && (
        <p>
          {t("Entry requires flat approval within 30 minutes of the request.")}
        </p>
      )}
      {bill && (
        <p>
          {t(
            "Admins record offline payments. Bills are visible to assigned owners and admins.",
          )}
        </p>
      )}
      {power && (
        <p>{t("Staff reports only. Restoration times are estimates.")}</p>
      )}
      <p role="status">{busy ? t("Loading…") : t(msg)}</p>
      {data && (
        <fieldset className="grid min-w-0 gap-4 border-0 p-0" disabled={busy}>
          {staff && form && (
            <form
              className="grid gap-3 rounded-xl bg-slate-50 p-4"
              onSubmit={(e) => {
                e.preventDefault();
                const d = Object.fromEntries(new FormData(e.currentTarget));
                const f = data.flats[Number(d.flat)];
                if (d.starts) d.starts = String(d.starts) + ":00+05:30";
                if (d.ends) d.ends = String(d.ends) + ":00+05:30";
                void run("create", {
                  ...d,
                  ...(f ? { wing: f.wing, unit: f.unit } : {}),
                });
              }}
            >
              {(gate || bill) && (
                <label>
                  {t("Flat")}
                  <select name="flat" required defaultValue="">
                    <option value="">{t("Choose flat")}</option>
                    {data.flats.map((f, i) => (
                      <option key={i} value={i}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                {t(title)}
                <input name="title" required maxLength={100} />
              </label>
              <label>
                {t(note)}
                <textarea name="note" required maxLength={600} />
              </label>
              {bill && (
                <>
                  <label>
                    {t("Amount")} (₹)
                    <input
                      type="number"
                      name="amount"
                      min="0.01"
                      step="0.01"
                      required
                    />
                  </label>
                  <label>
                    {t("Due date")}
                    <input type="date" name="due" required />
                  </label>
                </>
              )}
              {(event || power) && (
                <label>
                  {t("Start")} (IST)
                  <input type="datetime-local" name="starts" required />
                </label>
              )}
              {power && (
                <label>
                  {t("Expected restoration")} (IST)
                  <input type="datetime-local" name="ends" required />
                </label>
              )}
              <button>{t("Submit")}</button>
            </form>
          )}
          {bill && (
            <strong>
              {t("Outstanding balance")} · {money(total / 100)}
            </strong>
          )}
          <div className="flex flex-wrap gap-3 items-center">
            <input
              className="flex-1 min-w-0"
              type="search"
              aria-label={t("Search")}
              placeholder={t("Search")}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <button aria-pressed={active} onClick={() => toggle(!active)}>
              {t(active ? "Show all" : "Active only")}
            </button>
          </div>
          {!items.length && <p>{t("No matching records")}</p>}
          {items.map((x) => {
            const expired =
              gate &&
              ["Pending", "Approved"].includes(x.status) &&
              Date.parse(x.created) + 1800000 <= Date.now();
            const action = (op: string, label = op) => (
              <button
                onClick={() => {
                  if (
                    op !== "Cancelled" ||
                    window.confirm(t("Cancel this record?"))
                  )
                    void run(op, { id: x.id });
                }}
              >
                {t(label)}
              </button>
            );
            const status = expired
              ? "Expired"
              : bill && x.status === "Unpaid" && x.due! < today
                ? "Overdue"
                : event && x.status === "Scheduled" && !pending(x)
                  ? "Past"
                  : x.status;
            return (
              <section
                key={x.id}
                className="grid gap-3 rounded-xl border border-slate-200 p-4 break-words"
              >
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <h3>
                    {x.flat && x.flat + " · "}
                    {x.title}
                  </h3>
                  <strong className="rounded-lg bg-teal-50 p-2 text-teal-900">
                    {t(status)}
                  </strong>
                </div>
                <p className="whitespace-pre-wrap">{x.note}</p>
                {gate && <small>{date(x.created)} IST</small>}
                {x.starts && <strong>{date(x.starts)} IST</strong>}
                {power && x.ends && x.status === "Reported" && (
                  <p>
                    {t("Expected restoration")} · {date(x.ends)} IST
                  </p>
                )}
                {bill && (
                  <>
                    <strong>
                      {money(x.amount!)} · {t("Due date")} {x.due}
                    </strong>
                    {x.receipt && (
                      <p>
                        {t("Receipt reference")} · {x.receipt}
                      </p>
                    )}
                  </>
                )}
                {bill && online && pending(x) && (
                  <button onClick={() => pay(x.id)}>
                    {t("Pay online with Razorpay")}
                  </button>
                )}
                {bill && staff && pending(x) && (
                  <form
                    className="flex flex-wrap gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (window.confirm(t("Confirm full payment?")))
                        void run("Paid", {
                          id: x.id,
                          receipt: new FormData(e.currentTarget).get("receipt"),
                        });
                    }}
                  >
                    <input
                      name="receipt"
                      required
                      maxLength={80}
                      placeholder={t("Receipt reference")}
                      aria-label={t("Receipt reference")}
                    />
                    <button>{t("Record payment")}</button>
                  </form>
                )}
                <div className="flex flex-wrap gap-2">
                  {gate &&
                    !expired &&
                    x.canApprove &&
                    x.status === "Pending" && (
                      <>
                        {action("Approved", "Approve")}
                        {action("Denied", "Deny")}
                      </>
                    )}
                  {gate &&
                    staff &&
                    !expired &&
                    x.status === "Approved" &&
                    action("Entered", "Check in")}
                  {gate &&
                    staff &&
                    x.status === "Entered" &&
                    action("Exited", "Check out")}
                  {event &&
                    replies.map((a) => (
                      <button
                        key={a}
                        disabled={!pending(x)}
                        aria-pressed={x.answer === a}
                        onClick={() => run("rsvp", { id: x.id, answer: a })}
                      >
                        {x.answer === a ? "✓ " : ""}
                        {t(a)} · {x.counts?.[a] || 0}
                      </button>
                    ))}
                  {power &&
                    staff &&
                    pending(x) &&
                    action("Restored", "Mark restored")}
                  {staff &&
                    pending(x) &&
                    x.status !== "Entered" &&
                    action("Cancelled", "Cancel")}
                </div>
                <details>
                  <summary>{t("History")}</summary>
                  {x.history.map((h, i) => (
                    <p key={i}>
                      {[date(h.time) + " IST", t(h.action), h.name]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  ))}
                </details>
              </section>
            );
          })}
        </fieldset>
      )}
    </article>
  );
}
