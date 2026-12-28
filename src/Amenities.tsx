import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useLanguage, tr as t } from "./language";

type Venue = {
  id: string;
  label: string;
  capacity: number;
  opens: string;
  closes: string;
  active: boolean;
};
type Booking = {
  day: string;
  venue: string;
  start: string;
  end: string;
  mine: boolean;
  cancelled: boolean;
  upcoming: boolean;
  id?: string;
  name?: string;
  people?: number;
  purpose?: string;
};
type Desk = { venues: Venue[]; bookings: Booking[] };
export function Amenities({
  db,
  sid,
  admin,
}: {
  db: SupabaseClient;
  sid: string;
  admin: boolean;
}) {
  const lang = useLanguage();
  const today = new Date().toLocaleDateString("sv-SE", {
    timeZone: "Asia/Kolkata",
  });
  const [date, setDate] = useState(today),
    [selected, pick] = useState(""),
    [data, set] = useState<Desk>(),
    [busy, wait] = useState(true),
    [msg, tell] = useState(""),
    [history, review] = useState(false);
  const addDays = (date: string, n: number) =>
    new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10);
  const v = data?.venues.find((x) => x.id === selected) || data?.venues[0];
  const occupied = (d: string) =>
    data?.bookings.filter(
      (x) => x.day === d && x.venue === v?.id && !x.cancelled,
    ) || [];
  async function run(
    op = "list",
    details: object = {},
    form?: HTMLFormElement,
  ) {
    wait(true);
    tell("");
    let saved = false;
    try {
      if (op !== "list") {
        const mutation = await db.rpc("amenity_desk", { sid, op, details });
        if (mutation.error) {
          tell(
            mutation.error.message === "Time unavailable"
              ? "Time already booked"
              : "Check the details and refresh before retrying.",
          );
          return;
        }
        saved = true;
        form?.reset();
        if (op === "add") {
          pick(mutation.data);
          review(false);
        }
      }
      const res = await db.rpc("amenity_desk", {
        sid,
        op: "list",
        details: {},
      });
      if (res.error) throw res.error;
      set(res.data);
      if (saved) tell(op === "book" ? "Booking confirmed" : "Saved");
    } catch {
      set(undefined);
      tell(
        saved
          ? "Saved. Refresh to see changes."
          : "Action unavailable. Refresh and try again.",
      );
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void run();
  }, [sid]);
  const list = history
    ? data?.bookings.filter((x) => admin || x.mine) || []
    : occupied(date);
  return (
    <article className="space-y-4">
      <div className="flex gap-2 flex-wrap">
        {[false, true].map((x) => (
          <button
            key={String(x)}
            disabled={busy}
            aria-pressed={x === history}
            style={{
              background: x === history ? "#092841" : "#def4ef",
              color: x === history ? "white" : "#123349",
            }}
            onClick={() => {
              review(x);
              tell("");
            }}
          >
            {t(x ? (admin ? "All bookings" : "My bookings") : "Availability")}
          </button>
        ))}
        <button disabled={busy} onClick={() => run()}>
          {t("Refresh")}
        </button>
      </div>
      <p role="status">{busy ? t("Loading…") : t(msg)}</p>
      {data && (
        <fieldset disabled={busy} className="min-w-0 space-y-4 border-0 p-0">
          {admin && (
            <details open={!v}>
              <summary>{t("Add amenity")}</summary>
              <form
                className="grid sm:grid-cols-2 gap-3 p-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(
                    "add",
                    Object.fromEntries(new FormData(e.currentTarget)),
                    e.currentTarget,
                  );
                }}
              >
                <label>
                  {t("Amenity name")}
                  <input
                    name="label"
                    list="venue-types"
                    required
                    maxLength={65}
                  />
                </label>
                <datalist id="venue-types">
                  {["Clubhouse", "Community hall", "Terrace", "Gym"].map(
                    (x) => (
                      <option key={x} value={t(x)} />
                    ),
                  )}
                </datalist>
                <label>
                  {t("Capacity")}
                  <input
                    name="capacity"
                    type="number"
                    min="1"
                    max="10000"
                    required
                  />
                </label>
                <label>
                  {t("Opens")} (IST)
                  <input
                    name="start"
                    type="time"
                    required
                    defaultValue="08:00"
                  />
                </label>
                <label>
                  {t("Closes")} (IST)
                  <input name="end" type="time" required defaultValue="21:00" />
                </label>
                <button>{t("Save")}</button>
              </form>
            </details>
          )}
          {!v ? (
            <p>{t("No amenities added yet.")}</p>
          ) : (
            !history && (
              <>
                <div className="grid sm:grid-cols-2 gap-3">
                  <label>
                    {t("Amenity")}
                    <select
                      value={v.id}
                      onChange={(e) => {
                        pick(e.target.value);
                        tell("");
                      }}
                    >
                      {data.venues.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t("Booking date")}
                    <input
                      type="date"
                      min={today}
                      max={addDays(today, 90)}
                      value={date}
                      onChange={(e) => {
                        if (
                          e.target.value >= today &&
                          e.target.value <= addDays(today, 90)
                        )
                          setDate(e.target.value);
                        tell("");
                      }}
                    />
                  </label>
                </div>
                <div className="rounded-xl bg-slate-50 p-4 space-y-3">
                  <h3>
                    {v.label} · {t("Capacity")} {v.capacity}
                  </h3>
                  <p>
                    {v.opens} – {v.closes} IST ·{" "}
                    {t(v.active ? "Open for bookings" : "Bookings paused")}
                  </p>
                  {admin && (
                    <button onClick={() => run("toggle", { venue: v.id })}>
                      {t(v.active ? "Pause bookings" : "Resume bookings")}
                    </button>
                  )}
                  <div className="flex gap-2 overflow-x-auto">
                    {Array.from({ length: 7 }, (_, i) => addDays(date, i))
                      .filter((d) => d <= addDays(today, 90))
                      .map((d) => (
                        <button
                          type="button"
                          key={d}
                          aria-pressed={date === d}
                          style={{
                            background: date === d ? "#092841" : "white",
                            color: date === d ? "white" : "#123349",
                            display: "grid",
                            flex: "1 0 72px",
                            padding: 8,
                          }}
                          onClick={() => {
                            setDate(d);
                            tell("");
                          }}
                        >
                          {new Date(d).toLocaleDateString(lang + "-IN", {
                            weekday: "short",
                            day: "numeric",
                            timeZone: "Asia/Kolkata",
                          })}
                          <small>
                            {occupied(d).length} {t("booked")}
                          </small>
                        </button>
                      ))}
                  </div>
                </div>
                {v.active && (
                  <form
                    key={v.id + date}
                    className="grid sm:grid-cols-2 gap-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void run(
                        "book",
                        {
                          ...Object.fromEntries(new FormData(e.currentTarget)),
                          venue: v.id,
                          day: date,
                        },
                        e.currentTarget,
                      );
                    }}
                  >
                    <label>
                      {t("Start")} (IST)
                      <input
                        required
                        type="time"
                        name="start"
                        min={v.opens}
                        max={v.closes}
                      />
                    </label>
                    <label>
                      {t("End")} (IST)
                      <input
                        required
                        type="time"
                        name="end"
                        min={v.opens}
                        max={v.closes}
                      />
                    </label>
                    <label>
                      {t("People")}
                      <input
                        name="people"
                        required
                        type="number"
                        min="1"
                        max={v.capacity}
                      />
                    </label>
                    <label>
                      {t("Purpose")}
                      <input name="purpose" required maxLength={120} />
                    </label>
                    <button>{t("Reserve space")}</button>
                  </form>
                )}
                <h3>
                  {t("Reserved times")} · {date}
                </h3>
              </>
            )
          )}
          {v && !list.length && <p>{t("No bookings")}</p>}
          {list.map((x, i) => (
            <div key={i} className="border-t border-slate-200 py-3 space-y-2">
              <strong>
                {history && data.venues.find((y) => y.id === x.venue)?.label}{" "}
                {x.day} · {x.start} – {x.end} IST
              </strong>
              {x.id && (
                <p>
                  {x.mine ? t("You") : x.name} · {x.purpose} · {t("People")}{" "}
                  {x.people}
                </p>
              )}
              {x.cancelled
                ? t("Cancelled")
                : x.id &&
                  x.upcoming && (
                    <button
                      onClick={() => {
                        if (window.confirm(t("Cancel this record?")))
                          void run("cancel", { id: x.id });
                      }}
                    >
                      {t("Cancel booking")}
                    </button>
                  )}
            </div>
          ))}
        </fieldset>
      )}
    </article>
  );
}
