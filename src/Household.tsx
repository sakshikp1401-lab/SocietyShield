import { tr } from "./language";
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
            household_type: kind || null,
            residents: kind === "Vacant" ? 0 : Number(count),
          })
          .select("residents")
          .single();
        setMessage(
          error
            ? tr("Unable to save household details.")
            : tr("Household saved."),
        );
        setReady(true);
      }}
    >
      <h3>{tr("Household details")}</h3>
      <p className="text-sm">
        {tr(
          "Only admins can see the household type. Residents can update the count for their own flat.",
        )}
      </p>
      <fieldset
        disabled={!ready}
        className="grid gap-3 sm:grid-cols-2"
        onChange={() => setMessage("")}
      >
        <label>
          {tr("Household type")}
          <select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value);
              if (e.target.value === "Vacant") setCount("");
            }}
          >
            <option value="">{tr("Not recorded")}</option>
            {["Family", "Bachelors", "Other", "Vacant"].map((v) => (
              <option key={v} value={v}>
                {tr(v)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {tr("Number of residents")}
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
        <button>{tr("Save household")}</button>
      </fieldset>
      <p role="status">{message}</p>
    </form>
  );
}
