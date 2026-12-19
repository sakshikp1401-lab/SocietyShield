import { Utilities } from "./Utilities";
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Droplets, Zap, Megaphone } from "lucide-react";
const labels = {
  General: "General",
  Celebration: "Birthday or celebration",
  Event: "Community event",
  Water: "Water supply",
  MSEB: "MSEB electricity",
};
export function NoticeCategories() {
  return (
    <fieldset className="mb-4">
      <legend className="font-semibold">
        Categories · select all that apply
      </legend>
      <div className="flex flex-wrap gap-2 mt-2">
        {Object.entries(labels).map(([value, text]) => (
          <label key={value} className="noticeChoice">
            <input type="checkbox" name="category" value={value} />
            {text}
          </label>
        ))}
      </div>
      <p className="text-sm">Leave all unchecked for General.</p>
    </fieldset>
  );
}
type Notice = {
  categories: (keyof typeof labels)[];
  posted_flat: string | null;
  posted_by: string | null;
  posted_role: string | null;
  id: string;
  title: string;
  body: string;
  created_at: string;
};
export type Profile = {
  occupancy: string;
  rented: boolean;
  position_title: string | null;
};
type Scope = { db: SupabaseClient; sid: string; user: string };
export function Tenure({
  role,
  profile,
  flat,
  hint,
}: {
  role: string;
  profile?: Profile;
  flat?: string;
  hint?: string;
}) {
  const [owner, setOwner] = useState(profile?.occupancy !== "tenant");
  return (
    <>
      {(role === "committee" || role === "admin") && (
        <label>
          Committee position
          <input
            required={role === "committee"}
            name="position_title"
            maxLength={60}
            defaultValue={profile?.position_title ?? ""}
            placeholder="Secretary, Treasurer…"
          />
        </label>
      )}
      <label>
        Occupancy
        <select
          name="occupancy"
          value={owner ? "owner" : "tenant"}
          onChange={(e) => setOwner(e.target.value === "owner")}
        >
          <option value="owner">Owner</option>
          <option value="tenant">Tenant</option>
        </select>
      </label>
      {owner &&
        (!flat ? (
          <p className="text-sm" role="note">
            {hint ??
              "Assign a flat in Flat directory before enabling tenant invitations."}
          </p>
        ) : (
          <label key={flat}>
            <input
              type="checkbox"
              name="rented"
              value="true"
              defaultChecked={profile?.rented}
            />{" "}
            Flat is rented out · allow tenant invitations
          </label>
        ))}
    </>
  );
}
function useProfile({ db, sid, user }: Scope) {
  const [profile, set] = useState<Profile>();
  const [version, bump] = useState(0);
  useEffect(() => {
    let active = true;
    void db
      .from("residency")
      .select("occupancy,rented,position_title")
      .eq("society_id", sid)
      .eq("user_id", user)
      .maybeSingle()
      .then(({ data }) => {
        if (active) set(data ?? undefined);
      });
    return () => {
      active = false;
    };
  }, [sid, user, version, db]);
  return { profile, refresh: () => bump((n) => n + 1) };
}
export function Resident(
  props: Scope & {
    flat: string;
    role: string;
    profile?: Profile;
    reload: () => void;
  },
) {
  const { profile } = props;
  const [msg, say] = useState("");
  return (
    <details>
      <summary>
        {profile
          ? [
              profile.occupancy,
              profile.position_title,
              profile.rented ? "Rented" : "",
            ]
              .filter(Boolean)
              .join(" · ") + " · Edit"
          : "Set occupancy"}
      </summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const { error } = await props.db.rpc("set_residency", {
            sid: props.sid,
            person: props.user,
            tenure: data.get("occupancy"),
            leased: data.has("rented"),
            office: data.get("position_title"),
          });
          say(error?.message ?? "Saved");
          if (!error) {
            props.reload();
          }
        }}
      >
        <Tenure
          key={JSON.stringify(profile)}
          role={props.role}
          profile={profile}
          flat={props.flat}
        />
        <button>Save occupancy</button>
        <p role="status">{msg}</p>
      </form>
    </details>
  );
}
export function Services(
  props: Scope & {
    admin: boolean;
    page: string;
    email: string;
    identity?: { name?: string; authors?: Record<string, string> };
    blocks: { id: string; name: string; flats: { number: string }[] }[];
    reload: () => void;
    role: string;
    changePassword: () => void;
    active: boolean;
    water: boolean;
    flat: string;
  },
) {
  const { db, sid, admin, page, active, water } = props;
  const { profile, refresh } = useProfile(props);
  const [draft, rename] = useState<string>();
  const display = draft ?? props.identity?.name ?? "";
  const [items, set] = useState<Notice[]>([]),
    [requested, requests] = useState<string[]>([]),
    [msg, say] = useState(""),
    [busy, wait] = useState(false),
    [tenant, remember] = useState("");
  async function load() {
    if (page === "announcements" || page === "home") {
      const { data, error } = await db
        .from("board_entries")
        .select(
          "id,title,body,created_at,posted_by,posted_role,posted_flat,categories",
        )
        .eq("society_id", sid)
        .eq("kind", "Notice")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) say(error.message);
      else set(data ?? []);
    }
    if (admin && (page === "redevelopment" || page === "utilities")) {
      const r = await db
        .from("service_requests")
        .select("service")
        .eq("society_id", sid);
      requests((r.data ?? []).map((v) => v.service));
    }
  }
  useEffect(() => {
    void load();
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 60000);
    return () => clearInterval(timer);
  }, [sid, page]);
  async function request(service: string) {
    const r = await db
      .from("service_requests")
      .insert({ society_id: sid, service });
    say(r.error?.message ?? "Request recorded for SocietyShield review.");
    await load();
  }
  async function send(id: string) {
    wait(true);
    try {
      const r = await db.functions.invoke("send-invitation", {
        body: { sid, id },
      });
      say(
        r.data?.sent
          ? "Tenant invitation sent."
          : "Invitation saved. Retry in one minute.",
      );
      remember(r.data?.sent ? "" : id);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="servicePage">
      {(page === "home" || page === "announcements") && (
        <article>
          <small>
            <Megaphone /> SOCIETY UPDATES
          </small>
          <h2>
            {page === "home" ? "Recent announcements" : "Community board"}
          </h2>
          {page === "announcements" && (
            <details>
              <summary className="compose">+ New announcement</summary>
              {props.identity && !props.identity.name && (
                <p>
                  Save your name in{" "}
                  <a className="underline" href="?page=profile">
                    My profile
                  </a>{" "}
                  before posting.
                </p>
              )}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = e.currentTarget,
                    d = new FormData(f);
                  wait(true);
                  const { error } = await db.from("board_entries").insert({
                    society_id: sid,
                    kind: "Notice",
                    title: d.get("title"),
                    categories: d.has("category")
                      ? d.getAll("category")
                      : ["General"],
                    body: d.get("body"),
                  });
                  say(error?.message ?? "Published");
                  if (!error) {
                    f.reset();
                    await load();
                  }
                  wait(false);
                }}
              >
                <NoticeCategories />
                <input
                  name="title"
                  required
                  maxLength={105}
                  aria-label="Subject"
                  placeholder="Subject"
                />
                <textarea
                  name="body"
                  rows={4}
                  required
                  maxLength={1000}
                  aria-label="Announcement"
                  placeholder="Share the details, date and timings…"
                />
                <button disabled={busy}>Publish announcement</button>
              </form>
            </details>
          )}
          <div aria-live="polite">
            {!items.length && <p>No announcements yet.</p>}
            {items.slice(0, page === "home" ? 3 : 50).map((n) => (
              <section
                className="border-t border-teal-100 py-4 mt-4"
                key={n.id}
              >
                <div className="flex flex-wrap gap-2 mb-2">
                  {n.categories?.map((c) => (
                    <span
                      key={c}
                      className="rounded-full px-3 py-1 text-xs bg-teal-50 text-teal-900"
                    >
                      {labels[c]}
                    </span>
                  ))}
                </div>
                <strong>
                  {n.title.startsWith("Water · ") ? (
                    <Droplets />
                  ) : n.title.startsWith("MSEB · ") ? (
                    <Zap />
                  ) : null}
                  {n.title}
                </strong>
                <p className="whitespace-pre-wrap">{n.body}</p>
                <span className="byline">
                  {n.posted_by ||
                    props.identity?.authors?.[n.id] ||
                    "Name unavailable"}{" "}
                  {n.posted_flat && <>· {n.posted_flat} </>}·{" "}
                  {n.posted_role || "notice"} ·{" "}
                </span>
                <time className="text-sm">
                  {new Date(n.created_at).toLocaleString("en-IN", {
                    timeZone: "Asia/Kolkata",
                  })}{" "}
                  IST
                </time>
              </section>
            ))}
          </div>
        </article>
      )}
      {page === "profile" && (
        <article>
          <small>ACCOUNT</small>
          <div className="identity">
            <div>{(display || props.email || "?")[0].toUpperCase()}</div>
            <div>
              <h2>{display || "My account"}</h2>
              <p>{props.email}</p>
            </div>
          </div>
          <p className="capitalize">
            {props.role} · {props.flat || "No flat assigned"}
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              wait(true);
              const form = new FormData(e.currentTarget);
              const [wing, unit] = JSON.parse(String(form.get("flat") || "[]"));
              const r = await db.rpc("save_identity", {
                sid,
                label: display.trim(),
                office: form.get("office"),
                wing: wing ?? null,
                unit: unit ?? null,
                tenure: form.get("tenure"),
              });
              if (!r.error) {
                props.reload();
                refresh();
              }
              say(r.error?.message ?? "Profile saved.");
              wait(false);
            }}
          >
            <label>
              Full name shown in this society
              <input
                value={display}
                maxLength={60}
                required
                onChange={(e) => rename(e.target.value)}
              />
            </label>
            {admin && (
              <>
                <label>
                  Committee position (optional)
                  <input
                    name="office"
                    key={profile?.position_title}
                    defaultValue={profile?.position_title || ""}
                    maxLength={60}
                    placeholder="Chairperson, Secretary, Treasurer…"
                  />
                </label>
                <label>
                  Occupancy
                  <select
                    name="tenure"
                    key={profile?.occupancy}
                    required
                    defaultValue={profile?.occupancy || ""}
                  >
                    <option value="">Select occupancy</option>
                    <option value="owner">Owner</option>
                    <option value="tenant">Tenant</option>
                  </select>
                </label>
                <label>
                  My flat
                  <select name="flat">
                    <option value="">{props.flat || "No flat assigned"}</option>
                    {props.blocks.map((b) => (
                      <optgroup key={b.id} label={b.name}>
                        {b.flats.map((f) => (
                          <option
                            key={f.number}
                            value={JSON.stringify([b.id, f.number])}
                          >
                            {b.name} · {f.number}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </label>
                <p>
                  Your name, committee position and assigned flat appear in
                  Society details.
                </p>
              </>
            )}
            <button disabled={busy || !display.trim()}>Save profile</button>
          </form>
          <button className="link" onClick={props.changePassword}>
            Change password
          </button>
          <small>RESIDENCY</small>
          {profile && (
            <p>
              {[props.flat, profile.occupancy, profile.position_title]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
          {profile?.rented && (
            <details>
              <summary>Invite my tenant · {props.flat}</summary>
              {tenant ? (
                <button onClick={() => send(tenant)} disabled={busy}>
                  Retry email
                </button>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = e.currentTarget,
                      d = new FormData(f);
                    wait(true);
                    const r = await db.rpc("tenant_invite", {
                      sid,
                      person_name: d.get("person"),
                      address: d.get("email"),
                    });
                    if (r.error) {
                      say(r.error.message);
                      wait(false);
                      return;
                    }
                    f.reset();
                    await send(r.data);
                  }}
                >
                  <label>
                    Tenant name
                    <input name="person" required maxLength={100} />
                  </label>
                  <label>
                    Tenant email
                    <input type="email" name="email" required />
                  </label>
                  <button disabled={busy}>Invite tenant</button>
                </form>
              )}
            </details>
          )}
        </article>
      )}
      {page === "redevelopment" && (
        <article>
          <h2>Redevelopment</h2>
          {active ? (
            <p>Active · See completed and remaining stages below.</p>
          ) : (
            <p>This society hasn’t activated redevelopment.</p>
          )}
          {admin && !active && (
            <button
              disabled={requested.includes("redevelopment")}
              onClick={() => request("redevelopment")}
            >
              {requested.includes("redevelopment")
                ? "Activation requested"
                : "Request redevelopment access"}
            </button>
          )}
        </article>
      )}
      {page === "utilities" && (
        <article>
          <h2>Utility updates</h2>
          <Utilities db={db} sid={sid} water={water} user={props.user} />
          {admin && !water && (
            <button
              disabled={requested.includes("water")}
              onClick={() => request("water")}
            >
              {requested.includes("water")
                ? "Water service requested"
                : "Request water sensors"}
            </button>
          )}
        </article>
      )}{" "}
      <p role="status">{msg}</p>
    </div>
  );
}
