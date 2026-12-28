import { useEffect, useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { tr as t, useLanguage } from "./language";

type Slot = {
  id: string;
  label: string;
  reserved: boolean;
  occupied: boolean;
  visitor: boolean;
  mine: boolean;
  flat: string | null;
};
type Vehicle = {
  id: string;
  plate: string;
  wheels: number;
  slot: string | null;
  owner: string | null;
  flat: string;
  occupancy: string | null;
  visitor: boolean;
  arrival: string | null;
  departed: string | null;
};
type Data = {
  slots: Slot[];
  vehicles: Vehicle[];
  home: string | null;
  flats: { wing: string; unit: string; label: string }[];
};

export function Parking({
  db,
  sid,
  role,
}: {
  db: SupabaseClient;
  sid: string;
  role: string;
}) {
  const admin = role === "admin",
    staff = admin || role === "committee",
    lang = useLanguage();
  const [data, set] = useState<Data>(),
    [busy, wait] = useState(true),
    [message, tell] = useState(""),
    [tab, choose] = useState("Spaces"),
    [filter, filterBy] = useState(""),
    [query, search] = useState("");
  async function run(
    op = "list",
    details: Record<string, unknown> = {},
    form?: HTMLFormElement,
  ) {
    wait(true);
    tell("");
    let saved = false;
    try {
      if (op !== "list") {
        const { error } = await db.rpc("parking_desk", { sid, op, details });
        if (error) {
          tell(
            error.message === "No recipients"
              ? "No recipients"
              : error.code === "23505"
                ? "Plate or space already in use"
                : error.code === "23514"
                  ? "Check the plate or space label"
                  : "Action unavailable. Refresh and try again.",
          );
          return;
        }
        form?.reset();
        saved = true;
      }
      const result = await db.rpc("parking_desk", {
        sid,
        op: "list",
        details: {},
      });
      if (result.error) throw result.error;
      set(result.data);
      if (saved) tell(op === "report" ? "Issue reported" : "Saved");
    } catch {
      set(undefined);
      tell(
        saved
          ? "Saved. Refresh to see changes."
          : "Unable to complete request. Check access and try again.",
      );
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void run();
  }, [sid]);
  function submit(op: string, extra: Record<string, string> = {}) {
    return (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const fields = Object.fromEntries(new FormData(e.currentTarget));
      const flat = fields.flat ? data?.flats[Number(fields.flat)] : undefined;
      delete fields.flat;
      void run(
        op,
        {
          ...fields,
          ...extra,
          ...(flat ? { wing: flat.wing, unit: flat.unit } : {}),
        },
        e.currentTarget,
      );
    };
  }
  const slots = data?.slots || [],
    vehicles = data?.vehicles || [];
  const visitors = slots.filter((x) => x.visitor && !x.occupied);
  const flatPicker = (
    <select required name="flat" aria-label={t("Flat")} defaultValue="">
      <option value="">{t("Choose flat")}</option>
      {data?.flats.map((f, i) => (
        <option key={i} value={i}>
          {f.label}
        </option>
      ))}
    </select>
  );
  const fields = (
    <>
      <label>
        {t("Vehicle number")}
        <input
          name="plate"
          required
          maxLength={22}
          placeholder="MH 01 AB 1234"
          autoCapitalize="characters"
        />
      </label>
      <label>
        {t("Vehicle type")}
        <select name="wheels">
          <option value="2">{t("Two-wheeler")}</option>
          <option value="4">{t("Four-wheeler")}</option>
        </select>
      </label>
    </>
  );
  const pick = (items: Slot[]) => (
    <select required name="slot" aria-label={t("Space")} defaultValue="">
      <option value="">{t("Choose space")}</option>
      {items.map((x) => (
        <option key={x.id} value={x.id}>
          {x.label}
        </option>
      ))}
    </select>
  );
  const state = (x: Slot) =>
    x.occupied ? "Occupied" : x.reserved ? "Reserved · empty" : "Available";
  const visible = slots.filter(
    (x) =>
      (!filter ||
        filter === state(x) ||
        (filter === "My spaces" && x.mine) ||
        (filter === "Visitor" && x.visitor)) &&
      [x.label, x.flat]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const list = vehicles.filter(
    (v) => v.visitor === (tab === "Visitor parking"),
  );
  return (
    <article className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {[
          "Spaces",
          "Vehicles",
          ...(staff ? ["Visitor parking"] : []),
          "Report issue",
        ].map((x) => (
          <button
            key={x}
            aria-pressed={tab === x}
            style={{
              background: tab === x ? "#092841" : "#def4ef",
              color: tab === x ? "white" : "#123349",
            }}
            onClick={() => {
              choose(x);
              tell("");
            }}
          >
            {t(x)}
          </button>
        ))}
        <button disabled={busy} onClick={() => run()}>
          {t("Refresh")}
        </button>
      </div>
      <p role="status">{busy ? t("Loading…") : t(message)}</p>
      {data && (
        <fieldset disabled={busy} className="min-w-0 space-y-4 border-0 p-0">
          {tab === "Spaces" ? (
            <>
              <div className="grid grid-cols-3 gap-2">
                {["Available", "Reserved · empty", "Occupied"].map((x) => (
                  <div key={x} className="rounded-xl bg-slate-100 p-3">
                    <strong className="block text-2xl">
                      {slots.filter((y) => state(y) === x).length}
                    </strong>
                    {t(x)}
                  </div>
                ))}
              </div>
              {admin && (
                <form
                  className="grid gap-3 sm:grid-cols-3 items-end"
                  onSubmit={submit("add")}
                >
                  <label>
                    {t("Space label")}
                    <input
                      name="label"
                      required
                      maxLength={30}
                      placeholder="A-01"
                    />
                  </label>
                  <label>
                    {t("Use")}
                    <select name="visitor">
                      <option value="false">{t("Resident")}</option>
                      <option value="true">{t("Visitor")}</option>
                    </select>
                  </label>
                  <button>{t("Add space")}</button>
                </form>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  aria-label={t("Find space")}
                  placeholder={t("Find space")}
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <select
                  aria-label={t("Status")}
                  value={filter}
                  onChange={(e) => filterBy(e.target.value)}
                >
                  <option value="">{t("All spaces")}</option>
                  {[
                    "My spaces",
                    "Available",
                    "Occupied",
                    "Reserved · empty",
                    "Visitor",
                  ].map((x) => (
                    <option key={x} value={x}>
                      {t(x)}
                    </option>
                  ))}
                </select>
              </div>
              {!visible.length && <p>{t("No spaces found")}</p>}
              <div className="grid gap-3 md:grid-cols-2">
                {visible.map((x) => (
                  <div
                    key={x.id}
                    className="rounded-xl border border-slate-200 p-4 space-y-2 break-words"
                  >
                    <strong>
                      {x.label} · {t(x.visitor ? "Visitor" : "Resident")}
                    </strong>
                    <p>
                      {t(state(x))} {x.flat && " · " + x.flat}{" "}
                      {x.mine && " · " + t("My flat")}
                    </p>
                    {admin &&
                      !x.visitor &&
                      !x.occupied &&
                      (x.reserved ? (
                        <button onClick={() => run("release", { slot: x.id })}>
                          {t("Release space")}
                        </button>
                      ) : (
                        <form
                          className="grid gap-2"
                          onSubmit={submit("assign", { slot: x.id })}
                        >
                          {flatPicker}
                          <button>{t("Assign")}</button>
                        </form>
                      ))}
                  </div>
                ))}
              </div>
            </>
          ) : tab === "Report issue" ? (
            <>
              <p>
                {t(
                  "Notify admins and the affected flat without sharing vehicle numbers.",
                )}
              </p>
              <form className="grid gap-3" onSubmit={submit("report")}>
                {pick(slots)}
                <select name="reason" aria-label={t("Issue")}>
                  {["Blocked access", "Unauthorised vehicle", "Damage"].map(
                    (x) => (
                      <option key={x} value={x}>
                        {t(x)}
                      </option>
                    ),
                  )}
                </select>
                <button disabled={!slots.length}>{t("Report issue")}</button>
              </form>
            </>
          ) : (
            <>
              {tab === "Vehicles" ? (
                data.home ? (
                  <form
                    className="grid gap-3 sm:grid-cols-3 items-end"
                    onSubmit={submit("register")}
                  >
                    {fields}
                    <button>{t("Register vehicle")}</button>
                  </form>
                ) : (
                  <p>
                    {t(
                      "Ask an admin to assign your flat before registering a vehicle.",
                    )}
                  </p>
                )
              ) : visitors.length ? (
                <form
                  className="grid gap-3 sm:grid-cols-2"
                  onSubmit={submit("visit")}
                >
                  {fields}
                  {flatPicker}
                  {pick(visitors)}
                  <button>{t("Check in")}</button>
                </form>
              ) : (
                <p>{t("No visitor spaces available")}</p>
              )}
              {tab === "Visitor parking" && (
                <small>
                  {t("Active visits and departures from the past seven days")}
                </small>
              )}
              {!list.length && <p>{t("No vehicles found")}</p>}
              {list.map((v) => {
                const free = slots.filter(
                  (x) =>
                    !x.visitor &&
                    !x.occupied &&
                    x.reserved &&
                    x.flat === v.flat,
                );
                return (
                  <div
                    key={v.id}
                    className="grid gap-2 border-t border-slate-200 py-3"
                  >
                    <strong>
                      {v.plate} ·{" "}
                      {t(v.wheels === 2 ? "Two-wheeler" : "Four-wheeler")}
                    </strong>
                    <p>
                      {[
                        v.flat,
                        v.owner,
                        v.occupancy ? t(v.occupancy) : null,
                        slots.find((x) => x.id === v.slot)?.label,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {v.arrival && (
                      <small>
                        {new Date(v.arrival).toLocaleString(lang + "-IN")} →{" "}
                        {v.departed
                          ? new Date(v.departed).toLocaleString(lang + "-IN")
                          : t("Occupied")}
                      </small>
                    )}
                    {v.visitor ? (
                      !v.departed && (
                        <button
                          onClick={() => run("checkout", { entry: v.id })}
                        >
                          {t("Check out")}
                        </button>
                      )
                    ) : v.slot ? (
                      <button onClick={() => run("leave", { entry: v.id })}>
                        {t("Mark space empty")}
                      </button>
                    ) : (
                      <>
                        {free.length ? (
                          <form
                            className="flex gap-2 flex-wrap"
                            onSubmit={submit("park", { entry: v.id })}
                          >
                            {pick(free)}
                            <button>{t("Park vehicle")}</button>
                          </form>
                        ) : (
                          <small>
                            {t("No empty space assigned to this flat")}
                          </small>
                        )}
                        <button
                          onClick={() => {
                            if (window.confirm(t("Remove this vehicle?")))
                              void run("remove", { entry: v.id });
                          }}
                        >
                          {t("Remove vehicle")}
                        </button>
                      </>
                    )}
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
