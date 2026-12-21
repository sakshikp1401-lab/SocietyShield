import { Household } from "./Household";
import { Tenure, Resident, type Profile } from "./Services";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useState, useEffect, type FormEvent } from "react";
import { UserPlus } from "lucide-react";
import { displayDate } from "./records";
import { Wings } from "./Wings";
import { hindi, tr, workspaceUrl } from "./language";
import { useRef } from "react";
type Person = {
  id: string;
  name: string;
  role: string;
  unit?: string;
  email: string;
  expires: string;
  sid: string;
};
type Desk = {
  profiles?: Record<string, Profile>;
  members: Person[];
  pending: Person[];
};
export function Inbox({
  db,
  join,
}: {
  db: SupabaseClient;
  join: (s: string) => void;
}) {
  const [items, set] = useState<Person[]>([]);
  const [msg, say] = useState("");
  useEffect(() => {
    void db
      .rpc("member_desk", { sid: null, op: "inbox", details: {} })
      .then(({ data, error }) =>
        error ? say("Unable to check invitations.") : set(data),
      );
  }, [db]);
  async function accept(p: Person) {
    const { error } = await db.rpc("member_desk", {
      sid: p.sid,
      op: "accept",
      details: { id: p.id },
    });
    if (error?.code === "PS101") {
      location.assign("?invite=" + p.id);
      return;
    }
    if (error) return say(error.message);
    set((list) => list.filter((i) => i.id !== p.id));
    join(p.sid);
  }
  return (
    <>
      {msg && <p role="alert">{tr(msg)}</p>}
      {items.map((i) => (
        <article key={i.id}>
          <small>
            {tr("Society invitation ·")} {tr(i.role)}
          </small>
          <h2>{i.name}</h2>
          <button onClick={() => accept(i)}>{tr("Accept invitation")}</button>
        </article>
      ))}
    </>
  );
}
export function Members({
  names,
  db,
  sid,
  name,
  blocks,
  reload,
}: {
  db: SupabaseClient;
  sid: string;
  name: string;
  names?: Record<string, string>;
  blocks: { id: string; name: string; flats: { number: string }[] }[];
  reload?: () => void;
}) {
  const [desk, set] = useState<Desk>({ pending: [], members: [] });
  const [msg, say] = useState("");
  const [role, setRole] = useState("member");
  const [busy, wait] = useState(false);
  const formRef = useRef<HTMLDetailsElement>(null);
  const [selected, pick] = useState("");
  const [wing, choose] = useState("");
  const [member, person] = useState("");
  const [links, update] = useState<
    { user_id: string; building_id: string; flat: string }[]
  >([]);
  const [directoryMsg, notify] = useState("");
  async function loadUnits() {
    if (!reload) return;
    const all = [];
    for (let i = 0; ; i += 500) {
      const { data, error } = await db
        .from("member_units")
        .select("user_id,building_id,flat")
        .eq("society_id", sid)
        .order("user_id")
        .range(i, i + 499);
      if (error) {
        notify(error.message);
        return;
      }
      all.push(...data);
      if (data.length < 500) break;
    }
    update(all);
  }
  const currentWing = blocks.find((b) => b.id === wing) ?? blocks[0];
  const units = blocks.flatMap((b) =>
    b.flats.map((f) => ({
      label: b.name + " · " + f.number,
      building: b.id,
      flat: f.number,
    })),
  );
  async function send(id: string) {
    wait(true);
    try {
      const { data, error } = await db.functions.invoke("send-invitation", {
        body: { sid, id },
      });
      if (error || !data?.sent) throw new Error();
      say("Invitation email sent.");
    } catch {
      say(
        "Email not confirmed. Invitation saved. Retry after a minute or copy the invitation.",
      );
    } finally {
      wait(false);
    }
  }
  async function action(op: string, details: object = {}) {
    wait(true);
    const { data, error } = await db.rpc("member_desk", { sid, op, details });
    wait(false);
    if (error) {
      say(
        error.code === "23505"
          ? tr("An invitation is already pending.")
          : error.message,
      );
      return false;
    }
    set(data);
    if (op === "invite") {
      const address = String((details as { email: string }).email)
        .trim()
        .toLowerCase();
      const pending = (data as Desk).pending.find((p) => p.email === address);
      if (pending) await send(pending.id);
      else say("Check the pending invitations list.");
    } else say(op === "cancel" ? tr("Invitation cancelled.") : "");
    return true;
  }
  useEffect(() => {
    void action("list");
    void loadUnits();
  }, [sid, blocks.length]);
  function unitOf(id: string) {
    const u = links.find((l) => l.user_id === id);
    return u
      ? blocks.find((b) => b.id === u.building_id)?.name + " · " + u.flat
      : "";
  }
  const chosen = units.find(
    (u) => JSON.stringify([u.building, u.flat]) === selected,
  );
  async function assign() {
    if (!chosen || !member) return;
    wait(true);
    const { error } = await db.rpc("assign_unit", {
      sid,
      person: member,
      wing: chosen.building,
      unit: chosen.flat,
    });
    if (!error) {
      await loadUnits();
      await action("list");
      reload?.();
      person("");
    }
    notify(
      error?.message ??
        (hindi() ? "फ्लैट आवंटित किया गया।" : tr("Flat assigned.")),
    );
    wait(false);
  }
  async function invite(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const { unit, ...fields } = Object.fromEntries(new FormData(form));
    const choice = units[Number(unit)];
    if (
      await action("invite", {
        ...fields,
        building: choice?.building,
        flat: choice?.flat,
      })
    )
      form.reset();
  }
  return (
    <>
      {reload && (
        <Wings
          db={db}
          sid={sid}
          existing={blocks.map((b) => b.name)}
          done={() => {
            reload();
            notify(
              hindi()
                ? "फ्लैट बन गए हैं।"
                : tr("Flats created. Select a flat to assign a member."),
            );
          }}
        />
      )}
      {reload && currentWing && (
        <details className="directory" open>
          <summary>
            {tr("Flat directory")} · {blocks.length} {tr("wings")} ·{" "}
            {units.length} {tr("flats")}
          </summary>
          <select
            aria-label={tr("Wing")}
            value={currentWing.id}
            onChange={(e) => {
              choose(e.target.value);
              pick("");
              notify("");
            }}
          >
            {blocks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.flats.length})
              </option>
            ))}
          </select>
          <div className="units">
            {currentWing.flats.map((f) => {
              const key = JSON.stringify([currentWing.id, f.number]);
              const count = links.filter(
                (l) => l.building_id === currentWing.id && l.flat === f.number,
              ).length;
              return (
                <button
                  key={key}
                  className={count ? "occupied" : ""}
                  aria-pressed={key === selected}
                  onClick={() => {
                    pick(key);
                    notify("");
                    person("");
                  }}
                >
                  {f.number}
                  {count ? " · " + count : ""}
                </button>
              );
            })}
          </div>
          {chosen && (
            <>
              <b>{chosen.label}</b>
              {links
                .filter(
                  (l) =>
                    l.building_id === chosen.building && l.flat === chosen.flat,
                )
                .map((l) => (
                  <p key={l.user_id}>
                    {names?.[l.user_id] ||
                      desk.members.find((p) => p.id === l.user_id)?.name ||
                      tr("Name pending")}
                  </p>
                ))}
              <select
                aria-label={tr("Choose member")}
                value={member}
                onChange={(e) => person(e.target.value)}
              >
                <option value="">{tr("Choose member")}</option>
                {desk.members
                  .filter((p) => names?.[p.id]?.trim() || p.name?.trim())
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {names?.[p.id]?.trim() || p.name.trim()}
                    </option>
                  ))}
              </select>
              {desk.members.some(
                (p) => !names?.[p.id]?.trim() && !p.name?.trim(),
              ) && (
                <p>
                  {tr("Only named members can be selected. Save your name in")}{" "}
                  <a href="?page=profile" className="underline">
                    {tr("My profile")}
                  </a>{" "}
                  {tr("or ask the member to complete theirs.")}
                </p>
              )}
              <div className="actions">
                <button disabled={!member || busy} onClick={assign}>
                  {tr("Assign")} {chosen.label}
                </button>
                <button
                  onClick={() => {
                    if (formRef.current) {
                      formRef.current.open = true;
                      formRef.current.scrollIntoView({ block: "start" });
                    }
                  }}
                >
                  {tr("Invite")} · {chosen.label}
                </button>
              </div>
              <Household
                key={JSON.stringify([sid, chosen.building, chosen.flat])}
                db={db}
                sid={sid}
                building={chosen.building}
                flat={chosen.flat}
              />
            </>
          )}
          <div role="status">{tr(directoryMsg)}</div>
        </details>
      )}
      <details ref={formRef} className="roster">
        <summary>
          <UserPlus size={20} /> {tr("Add member ·")} {desk.members.length}{" "}
          {tr("active ·")} {desk.pending.length} {tr("invitations")}
        </summary>
        <form onSubmit={invite}>
          <div className="tiles">
            <label>
              {tr("Full name")}
              <input
                name="full_name"
                autoComplete="off"
                maxLength={100}
                required
              />
            </label>
            <label>
              {tr("Member email")}
              <input name="email" type="email" maxLength={254} required />
            </label>
            <label>
              {tr("Role")}
              <select
                name="role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                <option value="member">{tr("Member")}</option>
                <option value="committee">{tr("Committee")}</option>
              </select>
            </label>
            <label>
              {tr("Flat (optional)")}
              <select
                name="unit"
                value={String(chosen ? units.indexOf(chosen) : -1)}
                onChange={(e) => {
                  const u = units[Number(e.target.value)];
                  pick(u ? JSON.stringify([u.building, u.flat]) : "");
                  if (u) choose(u.building);
                }}
              >
                <option value="-1">{tr("No flat assigned")}</option>
                {units.map((u, i) => (
                  <option key={i} value={i}>
                    {u.label}
                  </option>
                ))}
              </select>
            </label>
            <Tenure
              role={role}
              flat={chosen?.label}
              hint={
                units.length
                  ? tr(
                      "Select a flat above to allow tenant invitations. You can invite an owner without a flat and assign one later.",
                    )
                  : tr(
                      "Add wings and flats first to enable tenant invitations. You can still invite a member now.",
                    )
              }
            />
          </div>
          <p>
            {tr(
              "We email the invitation automatically. New members set a password before joining. Invitations expire after seven days.",
            )}
          </p>
          <button disabled={busy}>{tr("Add member")}</button>
        </form>
        <p role="status">{tr(msg)}</p>
        {desk.pending.map((p) => {
          const text =
            "Join " +
            name +
            " on SocietyShield. Sign in with your invited email at " +
            workspaceUrl() +
            "?invite=" +
            p.id +
            " before " +
            new Date(p.expires).toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
            }) +
            " IST.";
          return (
            <div key={p.id} className="person">
              <b>
                {p.name} · {tr(p.role)}
              </b>{" "}
              {p.unit} · {p.email}
              {Date.parse(p.expires) > Date.now() ? (
                <>
                  <p>
                    {tr("Pending · expires")} {displayDate(p.expires)}
                  </p>
                  <div className="actions">
                    <button disabled={busy} onClick={() => send(p.id)}>
                      {tr("Resend invitation")}
                    </button>
                    <button
                      onClick={() =>
                        navigator.clipboard.writeText(text).then(
                          () => say("Invitation copied."),
                          () => say(text),
                        )
                      }
                    >
                      {tr("Copy invitation")}
                    </button>
                    <a
                      href={
                        "mailto:" +
                        encodeURIComponent(p.email) +
                        "?subject=SocietyShield%20invitation&body=" +
                        encodeURIComponent(text)
                      }
                    >
                      {tr("Open email draft")}
                    </a>
                  </div>
                  {["localhost", "127.0.0.1"].includes(location.hostname) && (
                    <p>
                      {tr(
                        "Local preview only. This address works on this computer. Use a deployed address for other devices.",
                      )}
                    </p>
                  )}
                </>
              ) : (
                <p>{tr("Expired")}</p>
              )}
              <button
                className="link"
                disabled={busy}
                onClick={() => action("cancel", { id: p.id })}
              >
                {tr("Cancel invitation")}
              </button>
            </div>
          );
        })}
        <h3>{tr("Active members")}</h3>
        {desk.members.map((p) => (
          <div className="person" key={p.id}>
            {names?.[p.id] || p.name || tr("Name pending")} · {tr(p.role)}{" "}
            {unitOf(p.id) || p.unit}
            {reload && (
              <Resident
                db={db}
                sid={sid}
                user={p.id}
                flat={unitOf(p.id)}
                profile={desk.profiles?.[p.id]}
                role={p.role}
                reload={() => {
                  void action("list");
                  reload();
                }}
              />
            )}
          </div>
        ))}
      </details>
    </>
  );
}
