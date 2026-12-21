import { MyHousehold } from "./Directory";
import {
  NoticeText,
  LanguageFields,
  versions,
  type LocalNotice,
} from "./NoticeText";
import { tr, useLanguage } from "./language";
import { Utilities } from "./Utilities";
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Megaphone } from "lucide-react";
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
        {tr("Categories · select all that apply")}
      </legend>
      <div className="flex flex-wrap gap-2 mt-2">
        {Object.entries(labels).map(([value, text]) => (
          <label key={value} className="noticeChoice">
            <input type="checkbox" name="category" value={value} />
            {tr(text)}
          </label>
        ))}
      </div>
      <p className="text-sm">{tr("Leave all unchecked for General.")}</p>
    </fieldset>
  );
}
export type Notice = LocalNotice & {
  categories: (keyof typeof labels)[];
  posted_flat: string | null;
  posted_by: string | null;
  posted_role: string | null;
  id: string;
  title: string;
  body: string;
  created_at: string;
};
type Tag = keyof typeof labels;
export function noticeGroups(
  items: Notice[],
  home: boolean,
): ["recent" | Tag, Notice[]][] {
  const posts = items.map((n) => {
    if (n.categories?.length) return n;
    const legacy = (Object.keys(labels) as Tag[]).find((c) =>
      n.title.startsWith(c + " · "),
    );
    return {
      ...n,
      title: legacy ? n.title.slice(legacy.length + 3) : n.title,
      categories: legacy ? [legacy] : ["General" as Tag],
    };
  });
  if (home) return [["recent", posts.slice(0, 3)]];
  return (Object.keys(labels) as Tag[]).flatMap((c) => {
    const list = posts.filter((n) => n.categories.includes(c));
    return list.length ? [[c, list] as [Tag, Notice[]]] : [];
  });
}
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
          {tr("Committee position")}
          <input
            required={role === "committee"}
            name="position_title"
            maxLength={60}
            defaultValue={profile?.position_title ?? ""}
            placeholder={tr("Secretary, Treasurer…")}
          />
        </label>
      )}
      <label>
        {tr("Occupancy")}
        <select
          name="occupancy"
          value={owner ? "owner" : "tenant"}
          onChange={(e) => setOwner(e.target.value === "owner")}
        >
          <option value="owner">{tr("Owner")}</option>
          <option value="tenant">{tr("Tenant")}</option>
        </select>
      </label>
      {owner &&
        (!flat ? (
          <p className="text-sm" role="note">
            {hint ??
              tr(
                "Assign a flat in Flat directory before enabling tenant invitations.",
              )}
          </p>
        ) : (
          <label key={flat}>
            <input
              type="checkbox"
              name="rented"
              value="true"
              defaultChecked={profile?.rented}
            />{" "}
            {tr("Flat is rented out · allow tenant invitations")}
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
              tr(profile.occupancy),
              profile.position_title && tr(profile.position_title),
              profile.rented ? tr("Rented") : "",
            ]
              .filter(Boolean)
              .join(" · ") +
            " · " +
            tr("Edit")
          : tr("Set occupancy")}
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
          say(error?.message ?? tr("Saved"));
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
        <button>{tr("Save occupancy")}</button>
        <p role="status">{tr(msg)}</p>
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
  const locale = useLanguage();
  const [formVersion, bumpForm] = useState(0);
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
          "id,title,body,created_at,posted_by,posted_role,posted_flat,categories,original_language,translations",
        )
        .eq("society_id", sid)
        .eq("kind", "Notice")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) say(error.message);
      else {
        const target = new URLSearchParams(location.search).get("notice");
        const all = data ?? [];
        if (
          page === "announcements" &&
          target &&
          /^[a-f0-9-]{36}$/.test(target) &&
          !all.some((n) => n.id === target)
        ) {
          const extra = await db
            .from("board_entries")
            .select("*")
            .eq("society_id", sid)
            .eq("kind", "Notice")
            .eq("id", target)
            .maybeSingle();
          if (extra.data) all.unshift(extra.data);
        }
        set(all);
      }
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
  useEffect(() => {
    if (location.hash.startsWith("#n-"))
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [items.length]);
  async function request(service: string) {
    const r = await db
      .from("service_requests")
      .insert({ society_id: sid, service });
    say(r.error?.message ?? tr("Request recorded for SocietyShield review."));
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
          ? tr("Tenant invitation sent.")
          : tr("Invitation saved. Retry in one minute."),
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
            <Megaphone /> {tr("SOCIETY UPDATES")}
          </small>
          <h2>
            {page === "home"
              ? tr("Recent announcements")
              : tr("Community board")}
          </h2>
          {page === "announcements" && (
            <details>
              <summary className="compose">{tr("+ New announcement")}</summary>
              {props.identity && !props.identity.name && (
                <p>
                  {tr("Save your name in")}{" "}
                  <a className="underline" href="?page=profile">
                    {tr("My profile")}
                  </a>{" "}
                  {tr("before posting.")}
                </p>
              )}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = e.currentTarget,
                    d = new FormData(f);
                  const localized = versions(d);
                  if (!localized) {
                    say(
                      tr(
                        "Enter both subject and message for every translation.",
                      ),
                    );
                    return;
                  }
                  wait(true);
                  const { error } = await db.from("board_entries").insert({
                    ...localized,
                    society_id: sid,
                    kind: "Notice",
                    title: d.get("title"),
                    categories: d.has("category")
                      ? d.getAll("category")
                      : ["General"],
                    body: d.get("body"),
                  });
                  say(error?.message ?? tr("Published"));
                  if (!error) {
                    f.reset();
                    bumpForm((n) => n + 1);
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
                  aria-label={tr("Subject")}
                  placeholder={tr("Subject")}
                />
                <textarea
                  name="body"
                  rows={4}
                  required
                  maxLength={1000}
                  aria-label={tr("Announcement")}
                  placeholder={tr("Share the details, date and timings…")}
                />
                <LanguageFields key={formVersion} />
                <button disabled={busy}>{tr("Publish announcement")}</button>
              </form>
            </details>
          )}
          <div aria-live="polite">
            {!items.length && <p>{tr("No announcements yet.")}</p>}
            {noticeGroups(items, page === "home").map(([key, records]) => (
              <div className="noticeGroup" key={key}>
                {key !== "recent" && (
                  <h3>
                    {tr(labels[key])} ({records.length})
                  </h3>
                )}
                {records.map((n) => (
                  <section
                    className="border-t border-teal-100 py-4 mt-4"
                    id={"n-" + n.id}
                    key={n.id}
                  >
                    <div className="flex flex-wrap gap-2 mb-2">
                      {n.categories?.map((c) => (
                        <span
                          key={c}
                          className="rounded-full px-3 py-1 text-xs bg-teal-50 text-teal-900"
                        >
                          {tr(labels[c])}
                        </span>
                      ))}
                    </div>
                    <NoticeText notice={n} />
                    <span className="byline">
                      {n.posted_by ||
                        props.identity?.authors?.[n.id] ||
                        tr("Name unavailable")}{" "}
                      {n.posted_flat && <>· {n.posted_flat} </>}·{" "}
                      {tr(n.posted_role || "notice")} ·{" "}
                    </span>
                    <time className="text-sm">
                      {new Date(n.created_at).toLocaleString(locale + "-IN", {
                        timeZone: "Asia/Kolkata",
                      })}{" "}
                      IST
                    </time>
                  </section>
                ))}
              </div>
            ))}
          </div>
        </article>
      )}
      {page === "profile" && (
        <article>
          <small>{tr("ACCOUNT")}</small>
          <div className="identity">
            <div>{(display || props.email || "?")[0].toUpperCase()}</div>
            <div>
              <h2>{display || tr("My account")}</h2>
              <p>{props.email}</p>
            </div>
          </div>
          <p className="capitalize">
            {tr(props.role)} · {props.flat || tr("No flat assigned")}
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
              say(r.error?.message ?? tr("Profile saved."));
              wait(false);
            }}
          >
            <label>
              {tr("Full name shown in this society")}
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
                  {tr("Committee position (optional)")}
                  <input
                    name="office"
                    key={profile?.position_title}
                    defaultValue={profile?.position_title || ""}
                    maxLength={60}
                    placeholder={tr("Chairperson, Secretary, Treasurer…")}
                  />
                </label>
                <label>
                  {tr("Occupancy")}
                  <select
                    name="tenure"
                    key={profile?.occupancy}
                    required
                    defaultValue={profile?.occupancy || ""}
                  >
                    <option value="">{tr("Select occupancy")}</option>
                    <option value="owner">{tr("Owner")}</option>
                    <option value="tenant">{tr("Tenant")}</option>
                  </select>
                </label>
                <label>
                  {tr("My flat")}
                  <select name="flat">
                    <option value="">
                      {props.flat || tr("No flat assigned")}
                    </option>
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
                  {tr(
                    "Your name, committee position and assigned flat appear in Society details.",
                  )}
                </p>
              </>
            )}
            <button disabled={busy || !display.trim()}>
              {tr("Save profile")}
            </button>
          </form>
          <button className="link" onClick={props.changePassword}>
            {tr("Change password")}
          </button>
          {props.flat && profile && !profile.rented && (
            <MyHousehold key={props.flat} db={db} sid={sid} flat={props.flat} />
          )}
          <small>{tr("RESIDENCY")}</small>
          {profile && (
            <p>
              {[
                props.flat,
                tr(profile.occupancy),
                profile.position_title && tr(profile.position_title),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
          {profile?.rented && (
            <details>
              <summary>
                {tr("Invite my tenant ·")} {props.flat}
              </summary>
              {tenant ? (
                <button onClick={() => send(tenant)} disabled={busy}>
                  {tr("Retry email")}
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
                    {tr("Tenant name")}
                    <input name="person" required maxLength={100} />
                  </label>
                  <label>
                    {tr("Tenant email")}
                    <input type="email" name="email" required />
                  </label>
                  <button disabled={busy}>{tr("Invite tenant")}</button>
                </form>
              )}
            </details>
          )}
        </article>
      )}
      {page === "redevelopment" && (
        <article>
          <h2>{tr("Redevelopment")}</h2>
          {active ? (
            <p>{tr("Active · See completed and remaining stages below.")}</p>
          ) : (
            <p>{tr("This society hasn’t activated redevelopment.")}</p>
          )}
          {admin && !active && (
            <button
              disabled={requested.includes("redevelopment")}
              onClick={() => request("redevelopment")}
            >
              {requested.includes("redevelopment")
                ? tr("Activation requested")
                : tr("Request redevelopment access")}
            </button>
          )}
        </article>
      )}
      {page === "utilities" && (
        <article>
          <h2>{tr("Utility updates")}</h2>
          <Utilities db={db} sid={sid} water={water} user={props.user} />
          {admin && !water && (
            <button
              disabled={requested.includes("water")}
              onClick={() => request("water")}
            >
              {requested.includes("water")
                ? tr("Water service requested")
                : tr("Request water sensors")}
            </button>
          )}
        </article>
      )}{" "}
      <p role="status">{tr(msg)}</p>
    </div>
  );
}
