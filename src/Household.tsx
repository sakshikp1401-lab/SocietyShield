import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

export function Household({
  db,
  sid,
  building,
  flat,
}: {
  db: SupabaseClient;
  sid: string;
  building: string;
  flat: string;
}) {
  const [kind, setKind] = useState("");
  const [count, setCount] = useState("");
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    void db
      .from("flat_households")
      .select("household_type,residents")
      .eq("society_id", sid)
      .eq("building_id", building)
      .eq("flat", flat)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setMessage("Unable to load household details.");
          return;
        }
        setKind(data?.household_type ?? "");
        setCount(String(data?.residents ?? ""));
        setReady(true);
      });
    return () => {
      active = false;
    };
  }, [db, sid, building, flat]);
  return (
    <form
      className="mt-5 border-t border-teal-100 pt-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!ready) return;
        setReady(false);
        setMessage("Saving…");
        const { error } = await db
          .from("flat_households")
          .upsert({
            society_id: sid,
            building_id: building,
            flat,
            household_type: kind,
            residents: kind === "Vacant" ? 0 : Number(count),
          })
          .select("residents")
          .single();
        setMessage(
          error ? "Unable to save household details." : "Household saved.",
        );
        setReady(true);
      }}
    >
      <h3>Household details</h3>
      <p className="text-sm">
        Only society admins can see these details. Count everyone living here,
        including residents without accounts.
      </p>
      <fieldset
        disabled={!ready}
        className="grid gap-3 sm:grid-cols-2"
        onChange={() => setMessage("")}
      >
        <label>
          Household type
          <select
            required
            value={kind}
            onChange={(e) => {
              setKind(e.target.value);
              if (e.target.value === "Vacant") setCount("");
            }}
          >
            <option value="">Not recorded</option>
            {["Family", "Bachelors", "Other", "Vacant"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Number of residents
          <input
            type="number"
            min={kind === "Vacant" ? 0 : 1}
            step="1"
            required
            readOnly={kind === "Vacant"}
            value={kind === "Vacant" ? "0" : count}
            onChange={(e) => setCount(e.target.value)}
          />
        </label>
        <button>Save household</button>
      </fieldset>
      <p role="status">{message}</p>
    </form>
  );
}
