import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { tr } from "./language";

type Scope = { db: SupabaseClient; sid: string };
export function MyHousehold({ db, sid, flat }: Scope & { flat: string }) {
  const [count, set] = useState("");
  const [busy, wait] = useState(true);
  const [msg, say] = useState("");
  useEffect(() => {
    let alive = true;
    void db.rpc("my_household", { sid }).then(({ error, data }) => {
      if (!alive) return;
      if (error) {
        say("Unable to load household details.");
        return;
      }
      set(data ? String(data) : "");
      wait(false);
    });
    return () => {
      alive = false;
    };
  }, [db, sid, flat]);
  return (
    <form
      className="residentCount"
      onSubmit={async (e) => {
        e.preventDefault();
        wait(true);
        const { error } = await db.rpc("my_household", {
          sid,
          headcount: Number(count),
        });
        say(
          error
            ? tr("Unable to save household details.")
            : tr("Household saved."),
        );
        wait(false);
      }}
    >
      <h3>
        {tr("My household")} · {flat}
      </h3>
      <p>
        {tr(
          "Optional. Include everyone living here, including yourself. This count is shared with your flat and society admins.",
        )}
      </p>
      <label>
        {tr("Number of residents")}
        <input
          type="number"
          min="1"
          max="2147483647"
          required
          value={count}
          disabled={busy}
          onChange={(e) => {
            set(e.target.value);
            say("");
          }}
        />
      </label>
      <button disabled={busy || !count}>{tr("Save household")}</button>
      <div role="status">{tr(msg)}</div>
    </form>
  );
}
type Plate = { building: string; flat: string; name: string | null };
export function Directory({
  db,
  sid,
  blocks,
}: Scope & {
  blocks: { id: string; name: string; flats: { number: string }[] }[];
}) {
  const [rows, set] = useState<Plate[]>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    let alive = true;
    async function load() {
      if (document.hidden) return;
      const { data, error } = await db.rpc("flat_nameplates", { sid });
      if (alive) {
        fail(!!error);
        if (!error) set(data ?? []);
      }
    }
    void load();
    const timer = setInterval(load, 30000);
    document.addEventListener("visibilitychange", load);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [sid, db, blocks]);
  if (failed) return <p role="alert">{tr("Unable to load the directory.")}</p>;
  if (!rows) return <p>{tr("Loading records…")}</p>;
  const names = new Map<string, string[]>();
  for (const row of rows) {
    const key = row.building + ":" + row.flat;
    const list = names.get(key) ?? [];
    list.push(row.name || tr("Name pending"));
    names.set(key, list);
  }
  return (
    <>
      {!blocks.length && <p>{tr("No flats yet")}</p>}
      {blocks.map((b) => (
        <table key={b.id} className="nameplates">
          <caption>
            {tr("Wing")} {b.name}
          </caption>
          <thead>
            <tr>
              <th>{tr("Flat")}</th>
              <th>{tr("Assigned members")}</th>
            </tr>
          </thead>
          <tbody>
            {b.flats.map((f) => (
              <tr key={f.number}>
                <th scope="row">{f.number}</th>
                <td>
                  {names.get(b.id + ":" + f.number)?.join(", ") ||
                    tr("Unassigned")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </>
  );
}
