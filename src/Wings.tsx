import { useState, type FormEvent } from "react";
import { hindi, tr } from "./language";
import type { SupabaseClient } from "@supabase/supabase-js";
import "./wings.css";
export type Wing = {
  name: string;
  floors: number;
  perFloor: number;
  start: number;
};
export function wingName(i: number) {
  return (i >= 26 ? "A" : "") + String.fromCharCode(65 + (i % 26));
}
export function flatNumbers(w: Wing) {
  return Array.from({ length: w.floors }, (_, i) =>
    Array.from(
      { length: w.perFloor },
      (_, n) => String(w.start + i || "G") + String(n + 1).padStart(2, "0"),
    ),
  );
}
export function Wings({
  db,
  sid,
  existing,
  done,
}: {
  db?: SupabaseClient;
  sid?: string;
  existing: string[];
  done?: () => void;
}) {
  const [count, size] = useState("1");
  const [custom, names] = useState(false);
  const [same, shared] = useState(true);
  const [preview, show] = useState<Wing[]>([]);
  const [error, say] = useState("");
  const [busy, wait] = useState(false);
  const n = Math.min(52, Math.max(1, Math.trunc(Number(count))));
  const slots = Array.from({ length: n }, (_, i) => i);
  function inspect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const wings = slots.map((i) => {
      const group = same ? 0 : i;
      return {
        name: custom ? String(data.get("name" + i)).trim() : wingName(i),
        floors: Number(data.get("floors" + group)),
        perFloor: Number(data.get("perFloor" + group)),
        start: Number(data.get("start" + group)),
      };
    });
    const used = new Set(existing.map((s) => s.trim().toLowerCase()));
    for (const w of wings) {
      if (!w.name || used.has(w.name.toLowerCase()))
        return say(
          hindi()
            ? "हर विंग का नाम अलग और नया होना चाहिए।"
            : "Enter a unique name for each new wing. Use Other names if a wing already exists.",
        );
      used.add(w.name.toLowerCase());
    }
    if (wings.reduce((sum, w) => sum + w.floors * w.perFloor, 0) > 5000)
      return say(
        hindi()
          ? "एक बार में अधिकतम 5000 फ्लैट बनाएँ।"
          : "Create up to 5,000 flats at a time.",
      );
    say("");
    show(wings);
  }
  async function save() {
    if (!db || !sid || !done) return;
    wait(true);
    try {
      const { error } = await db.rpc("setup_wings", { sid, wings: preview });
      if (error) {
        say(error.message);
        return;
      }
      show([]);
      done();
    } finally {
      wait(false);
    }
  }
  return (
    <details className="wingSetup" open={!existing.length}>
      <summary>{tr("Wing setup")}</summary>
      <form hidden={!!preview.length} onSubmit={inspect}>
        <div className="layoutFields">
          <label>
            {tr("Number of wings")}
            <input
              type="number"
              required
              min={1}
              max={52}
              value={count}
              onChange={(e) => size(e.target.value)}
            />
          </label>
          <label>
            {tr("Wing names")}
            <select
              value={custom ? "custom" : "letters"}
              onChange={(e) => names(e.target.value === "custom")}
            >
              <option value="letters">A, B, C…</option>
              <option value="custom">{tr("Other names")}</option>
            </select>
          </label>
        </div>
        {custom && (
          <div className="layoutFields">
            {slots.map((i) => (
              <label key={i}>
                {tr("Wing")} {i + 1}
                <input
                  name={"name" + i}
                  placeholder={wingName(i)}
                  maxLength={80}
                  required
                />
              </label>
            ))}
          </div>
        )}
        {n > 1 && (
          <label className="same">
            <input
              type="checkbox"
              checked={same}
              onChange={(e) => shared(e.target.checked)}
            />
            {tr("Same layout for every wing")}
          </label>
        )}
        {(same ? [0] : slots).map((i) => (
          <fieldset key={i}>
            <legend>
              {same && n > 1
                ? hindi()
                  ? "सभी विंग"
                  : tr("All wings")
                : tr("Wing") + " " + (custom ? i + 1 : wingName(i))}
            </legend>
            <div className="layoutFields">
              {(["floors", "perFloor", "start"] as const).map((k, j) => (
                <label key={k}>
                  {tr(["Floors", "Flats per floor", "First floor number"][j])}
                  <input
                    type="number"
                    required
                    name={k + i}
                    min={j === 2 ? 0 : 1}
                    max={[150, 99, 100][j]}
                    defaultValue={[5, 4, 1][j]}
                  />
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <p>
          {hindi()
            ? "भूतल के लिए 0 से शुरू करें (G01, G02)। पहली मंज़िल के लिए 1 से शुरू करें (101, 102)।"
            : tr(
                "Start at 0 for ground-floor flats G01, G02 or at 1 for 101, 102. Count every residential floor, including the first.",
              )}
        </p>
        <button>{tr("Preview flats")}</button>
      </form>
      {preview.length > 0 && (
        <>
          <h3>
            {preview.length} {tr("wings")} ·{" "}
            {preview.reduce((sum, w) => sum + w.floors * w.perFloor, 0)}{" "}
            {tr("flats")}
          </h3>
          <div className="wingPreview">
            {preview.map((w) => (
              <section key={w.name}>
                <b>
                  {w.name} · {w.floors} × {w.perFloor}
                </b>
                {flatNumbers(w).map((f) => (
                  <div key={f[0]}>{f.join(" · ")}</div>
                ))}
              </section>
            ))}
          </div>
          <div className="actions">
            {db ? (
              <button disabled={busy} onClick={save}>
                {tr("Create flats")}
              </button>
            ) : (
              <p>
                {hindi()
                  ? "यह पूर्वावलोकन है। सहेजने के लिए प्रशासक के रूप में लॉगिन करें।"
                  : tr("Preview only. Sign in as an administrator to save.")}
              </p>
            )}
            <button
              className="link"
              disabled={busy}
              onClick={() => {
                show([]);
                say("");
              }}
            >
              {tr("Edit layout")}
            </button>
          </div>
        </>
      )}
      {error && <p role="alert">{tr(error)}</p>}
    </details>
  );
}
