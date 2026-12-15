import type { SupabaseClient } from "@supabase/supabase-js";
import { useState, useEffect, type FormEvent } from "react";
import { UserPlus } from "lucide-react";
import { displayDate } from "./records";
type Person = {
  id: string;
  name: string;
  role: string;
  unit?: string;
  email: string;
  expires: string;
  sid: string;
};
type Desk = { members: Person[]; pending: Person[] };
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
    if (error) return say(error.message);
    set((list) => list.filter((i) => i.id !== p.id));
    join(p.sid);
  }
  return (
    <>
      {msg && <p role="alert">{msg}</p>}
      {items.map((i) => (
        <article key={i.id}>
          <small>Society invitation · {i.role}</small>
          <h2>{i.name}</h2>
          <button onClick={() => accept(i)}>Accept invitation</button>
        </article>
      ))}
    </>
  );
}
export function Members({
  db,
  sid,
  name,
  blocks,
}: {
  db: SupabaseClient;
  sid: string;
  name: string;
  blocks: { id: string; name: string; flats: { number: string }[] }[];
}) {
  const [desk, set] = useState<Desk>({ pending: [], members: [] });
  const [msg, say] = useState("");
  const [busy, wait] = useState(false);
  const units = blocks.flatMap((b) =>
    b.flats.map((f) => ({
      label: b.name + " · " + f.number,
      building: b.id,
      flat: f.number,
    })),
  );
  async function action(op: string, details: object = {}) {
    wait(true);
    const { data, error } = await db.rpc("member_desk", { sid, op, details });
    wait(false);
    if (error) {
      say(
        error.code === "23505"
          ? "An invitation is already pending."
          : error.message,
      );
      return false;
    }
    set(data);
    say(
      op === "invite"
        ? "Invitation ready. Share the sign-in instructions below."
        : op === "cancel"
          ? "Invitation cancelled."
          : "",
    );
    return true;
  }
  useEffect(() => {
    void action("list");
  }, [sid]);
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
    <details className="roster">
      <summary>
        <UserPlus size={20} /> Add member · {desk.members.length} active ·{" "}
        {desk.pending.length} invitations
      </summary>
      <form onSubmit={invite}>
        <div className="tiles">
          <label>
            Full name
            <input
              name="full_name"
              autoComplete="off"
              maxLength={100}
              required
            />
          </label>
          <label>
            Member email
            <input name="email" type="email" maxLength={254} required />
          </label>
          <label>
            Role
            <select name="role">
              <option value="member">Member</option>
              <option value="committee">Committee</option>
            </select>
          </label>
          <label>
            Flat (optional)
            <select name="unit">
              <option value="-1">No flat assigned</option>
              {units.map((u, i) => (
                <option key={i} value={i}>
                  {u.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p>
          Invitations last seven days. The recipient signs in with this email to
          accept. No email is sent automatically.
        </p>
        <button disabled={busy}>Add member</button>
      </form>
      <p role="status">{msg}</p>
      {desk.pending.map((p) => {
        const text =
          "Join " +
          name +
          " on SocietyShield. Sign in with your invited email at " +
          location.origin +
          " and select Accept invitation before " +
          new Date(p.expires).toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
          }) +
          " IST.";
        return (
          <div key={p.id} className="person">
            <b>
              {p.name} · {p.role}
            </b>{" "}
            {p.unit} · {p.email}
            {Date.parse(p.expires) > Date.now() ? (
              <>
                <p>Pending · expires {displayDate(p.expires)}</p>
                <div className="actions">
                  <button
                    onClick={() =>
                      navigator.clipboard.writeText(text).then(
                        () => say("Invitation copied."),
                        () => say(text),
                      )
                    }
                  >
                    Copy invitation
                  </button>
                  <a
                    href={
                      "mailto:" +
                      encodeURIComponent(p.email) +
                      "?subject=SocietyShield%20invitation&body=" +
                      encodeURIComponent(text)
                    }
                  >
                    Open email draft
                  </a>
                </div>
                {["localhost", "127.0.0.1"].includes(location.hostname) && (
                  <p>
                    Local preview only. This address works on this computer. Use
                    a deployed address for other devices.
                  </p>
                )}
              </>
            ) : (
              <p>Expired</p>
            )}
            <button
              className="link"
              disabled={busy}
              onClick={() => action("cancel", { id: p.id })}
            >
              Cancel invitation
            </button>
          </div>
        );
      })}
      <h3>Active members</h3>
      {desk.members.map((p) => (
        <div className="person" key={p.id}>
          {p.name || "Account " + p.id.slice(0, 8)} · {p.role} {p.unit}
        </div>
      ))}
    </details>
  );
}
