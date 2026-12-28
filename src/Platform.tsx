import { createContext, useEffect, useState, type ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ShieldCheck, RefreshCw, Building2 } from "lucide-react";
import { useLanguage } from "./language";
import "./platform.css";

const modules = {
  safety: "SOS & safety",
  helpers: "Domestic staff",
  amenities: "Amenities",
  accounts: "Society accounts",
  gate: "Visitors & gate",
  billing: "Maintenance bills",
  events: "Meetings & events",
  outages: "Power outages",
  parking: "Parking & vehicles",
  complaints: "Complaints & requests",
  announcements: "Announcements",
  chat: "Chat & polls",
  documents: "Document vault",
  redevelopment: "Redevelopment",
  water: "Water sensors",
};
type Item = { id: string; name: string; address: string };
type Request = Item & { email: string; submitted: string; underway: boolean };
type Active = Item & {
  members: number;
  flats: number;
  requested: string[];
  modules: Record<string, boolean>;
};
type Data = { requests: Request[]; societies: Active[] };
type Access = {
  operator?: boolean;
  application?: { name: string; state: string; reason: string };
};
export const PendingRegistration = createContext(false);
export function Platform({
  db,
  children,
}: {
  db: SupabaseClient;
  children: ReactNode;
}) {
  const [access, set] = useState<Access>({});
  const lang = useLanguage();
  useEffect(() => {
    let alive = true;
    void db.rpc("platform_access").then(({ data }) => {
      if (alive) set(data ?? {});
    });
    return () => {
      alive = false;
    };
  }, [db]);
  const a = access.application;
  if (access.operator && new URLSearchParams(location.search).has("platform"))
    return <Panel db={db} />;
  return (
    <>
      {access.operator && (
        <div className="operatorBar">
          <a href="?platform=1">
            <ShieldCheck size={18} />
            Super Admin
          </a>
        </div>
      )}
      {a && a.state !== "approved" && (
        <section className="applicationStatus">
          <h2>{a.name}</h2>
          <p>
            {a.state === "pending"
              ? lang === "hi"
                ? "अनुमोदन की प्रतीक्षा है।"
                : lang === "mr"
                  ? "मंजुरीची प्रतीक्षा आहे."
                  : "Awaiting SocietyShield approval. You can set up flats after approval."
              : lang === "hi"
                ? "अस्वीकृत"
                : lang === "mr"
                  ? "नाकारले"
                  : "Registration declined"}{" "}
            {a.reason}
          </p>
          <button onClick={() => location.reload()}>
            {lang === "hi"
              ? "स्थिति जाँचें"
              : lang === "mr"
                ? "स्थिती तपासा"
                : "Check status"}
          </button>
        </section>
      )}
      <PendingRegistration.Provider value={a?.state === "pending"}>
        {children}
      </PendingRegistration.Provider>
    </>
  );
}
export function Panel({ db }: { db: SupabaseClient }) {
  const [data, set] = useState<Data>(),
    [busy, wait] = useState(false),
    [message, say] = useState(""),
    [query, search] = useState(""),
    [filter, show] = useState("all");
  async function run(
    action = "list",
    target?: string,
    enabled?: boolean,
    reason?: string,
  ) {
    wait(true);
    say("");
    const { data: next, error } = await db.rpc("platform_manage", {
      action,
      target,
      enabled,
      reason,
    });
    wait(false);
    if (error) {
      set(undefined);
      say(error.message);
      return;
    }
    set(next);
    say(
      action === "list"
        ? ""
        : action === "approve"
          ? "Society approved."
          : action === "decline"
            ? "Registration declined."
            : "Module updated.",
    );
  }
  useEffect(() => {
    void run();
  }, [db]);
  const match = (x: Item) =>
    [x.name, x.address]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase());
  const pending = data?.requests.filter(match) ?? [],
    active =
      data?.societies.filter(
        (x) => match(x) && (filter !== "requested" || x.requested.length),
      ) ?? [];
  return (
    <section className="platform">
      <div className="platformTop">
        <div>
          <small>SocietyShield / Super Admin</small>
          <h1>Society management</h1>
        </div>
        <a href="?page=home">My workspace</a>
      </div>
      {data && (
        <div className="platformStats">
          {[
            ["Awaiting approval", data.requests.length],
            ["Active societies", data.societies.length],
            ["Memberships", data.societies.reduce((n, s) => n + s.members, 0)],
            ["Flats", data.societies.reduce((n, s) => n + s.flats, 0)],
          ].map(([k, n]) => (
            <div key={k}>
              {k}
              <strong>{n}</strong>
            </div>
          ))}
        </div>
      )}
      <div className="platformTools">
        <input
          type="search"
          aria-label="Search societies"
          placeholder="Search name or address"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Filter societies"
          value={filter}
          onChange={(e) => show(e.target.value)}
        >
          <option value="all">All societies</option>
          <option value="pending">Awaiting approval</option>
          <option value="active">Active societies</option>
          <option value="requested">Module requests</option>
        </select>
        <button disabled={busy} onClick={() => run()}>
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>
      <p role="status">{busy ? "Updating…" : message}</p>
      {data && ["all", "pending"].includes(filter) && (
        <>
          <h2>Registration requests ({pending.length})</h2>
          {!pending.length && <p>No pending registrations.</p>}
          {pending.map((r) => (
            <article key={r.id}>
              <h3>{r.name}</h3>
              <p>{r.address}</p>
              <p>
                {r.email} · {new Date(r.submitted).toLocaleDateString("en-IN")}
              </p>
              <p>
                {r.underway
                  ? "Approval includes redevelopment access."
                  : "Redevelopment starts disabled."}
              </p>
              <div className="reviewActions">
                <button
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm(
                        "Approve " +
                          r.name +
                          " and give " +
                          r.email +
                          " society admin access?",
                      )
                    )
                      void run("approve", r.id);
                  }}
                >
                  Approve
                </button>
                <button
                  className="decline"
                  disabled={busy}
                  onClick={() => {
                    const reason = prompt(
                      "Why are you declining " +
                        r.name +
                        "? The applicant will see this reason.",
                    );
                    if (reason?.trim())
                      void run("decline", r.id, undefined, reason);
                  }}
                >
                  Decline
                </button>
              </div>
            </article>
          ))}
        </>
      )}
      {data && filter !== "pending" && (
        <>
          <h2>Active societies ({active.length})</h2>
          <p>
            Changes apply to the selected society. Refresh open workspaces to
            update navigation.
          </p>
          {!active.length && <p>No matching societies.</p>}
          {active.map((s) => (
            <article key={s.id}>
              <h3>
                <Building2 size={20} />
                {s.name}
              </h3>
              <p>{s.address}</p>
              <p>
                {s.members} members · {s.flats} flats
              </p>
              <div className="platformModules">
                {Object.entries(modules).map(([key, label]) => (
                  <label key={key}>
                    <span>
                      {label}
                      {s.requested.includes(key) && <small>Requested</small>}
                    </span>
                    <input
                      type="checkbox"
                      role="switch"
                      aria-label={label + " · " + s.name}
                      checked={s.modules[key]}
                      disabled={busy}
                      onChange={() => {
                        if (
                          !s.modules[key] ||
                          confirm(
                            "Disable " +
                              label +
                              " for " +
                              s.name +
                              "?" +
                              (key === "redevelopment"
                                ? " Existing public status links will be revoked."
                                : ""),
                          )
                        )
                          void run(key, s.id, !s.modules[key]);
                      }}
                    />
                  </label>
                ))}
              </div>
            </article>
          ))}
        </>
      )}
    </section>
  );
}
