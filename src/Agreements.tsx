import { useState, useEffect } from "react";
import { useLanguage, tr } from "./language";
import type { SupabaseClient } from "@supabase/supabase-js";
type Lease = {
  person: string;
  name: string;
  flat: string;
  joined: string;
  starts: string;
  months: number;
  expires: string;
};
export function expiry(start: string, months: number) {
  if (!start || !Number.isInteger(months) || months < 1 || months > 1200)
    return "";
  const date = new Date(start + "T00:00:00Z");
  if (!Number.isFinite(+date)) return "";
  const day = date.getUTCDate();
  date.setUTCMonth(date.getUTCMonth() + months, 1);
  const last = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  ).getUTCDate();
  date.setUTCDate(Math.min(day - 1, last));
  return date.toISOString().slice(0, 10);
}
export function Agreements({ db, sid }: { db: SupabaseClient; sid: string }) {
  const lang = useLanguage(),
    t = (a: string, b: string, c: string) =>
      lang === "hi" ? b : lang === "mr" ? c : a;
  const [rows, set] = useState<Lease[]>([]),
    [status, say] = useState(""),
    [busy, wait] = useState(false);
  async function run(person?: string, details?: object) {
    wait(true);
    const r = await db.rpc("rental_schedule", { sid, person, details });
    wait(false);
    if (r.error) {
      say(
        t(
          "Cannot load or save agreement. Check assignment and dates.",
          "आवंटन व तारीखें जाँचें।",
          "वाटप व तारखा तपासा.",
        ),
      );
      return;
    }
    set(r.data || []);
    if (location.hash === "#rental")
      requestAnimationFrame(() =>
        document.getElementById("rental")?.scrollIntoView(),
      );
    if (person) say(t("Updated", "अपडेट किया", "बदल जतन केले"));
  }
  useEffect(() => {
    void run();
  }, [db, sid]);
  if (!rows.length && !status) return null;
  return (
    <article id="rental" className="rental">
      <h2>{t("Rental agreements", "किराया समझौते", "भाडे करार")}</h2>
      <p>
        {t(
          "Confirm the expiry on your signed agreement. Reminders go to the tenant and assigned renting owners 30, 7 and 1 day before expiry and on the day.",
          "समाप्ति तिथि जाँचें। किरायेदार और मकान मालिक को 30, 7 और 1 दिन पहले और अंतिम दिन सूचना मिलेगी।",
          "अंतिम तारीख तपासा. भाडेकरू आणि घरमालकाला ३०, ७ आणि १ दिवस आधी व अंतिम दिवशी सूचना मिळेल.",
        )}
      </p>
      {rows.map((l) => (
        <details key={l.person + (l.expires || "")} open={rows.length === 1}>
          <summary>
            {l.flat} · {l.name || tr("Tenant")} {l.expires && " · " + l.expires}
          </summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(
                l.person,
                Object.fromEntries(new FormData(e.currentTarget)),
              );
            }}
            onChange={(e) => {
              const form = e.currentTarget;
              const field = (n: string) =>
                form.elements.namedItem(n) as HTMLInputElement;
              if (!(e.target instanceof HTMLInputElement)) return;
              const key = e.target.name;
              if (key === "joined" && !field("starts").value)
                field("starts").value = field("joined").value;
              if (
                (key !== "expires" && key !== "joined") ||
                !field("expires").value
              )
                field("expires").value = expiry(
                  field("starts").value,
                  Number(field("months").value),
                );
            }}
          >
            <label>
              {t(
                "Tenant joining date",
                "किरायेदार की प्रवेश तिथि",
                "भाडेकरूची प्रवेश तारीख",
              )}
              <input
                required
                type="date"
                name="joined"
                defaultValue={l.joined || ""}
              />
            </label>
            <label>
              {t("Agreement starts", "अनुबंध आरंभ", "करार सुरू")}
              <input
                required
                type="date"
                name="starts"
                defaultValue={l.starts || ""}
              />
            </label>
            <label>
              {t(
                "Term in months · 12 = 1 year",
                "अवधि महीने में · 12 = 1 वर्ष",
                "कालावधी महिन्यांत · १२ = १ वर्ष",
              )}
              <input
                required
                type="number"
                name="months"
                list="terms"
                min="1"
                max="1200"
                defaultValue={l.months || 12}
              />
            </label>
            <label>
              {t("Confirmed expiry", "समाप्ति तिथि", "अंतिम तारीख")}
              <input
                required
                type="date"
                name="expires"
                defaultValue={l.expires || ""}
              />
            </label>
            <button disabled={busy}>
              {t("Save agreement", "अनुबंध सहेजें", "करार जतन करा")}
            </button>
            {l.expires && (
              <button
                type="button"
                className="link"
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      t(
                        "End this schedule?",
                        "सूचनाएँ बंद करें?",
                        "स्मरणपत्रे बंद करायची?",
                      ),
                    )
                  )
                    void run(l.person, { end: true });
                }}
              >
                {t("End schedule", "सूचनाएँ बंद करें", "स्मरणपत्रे बंद करा")}
              </button>
            )}
          </form>
        </details>
      ))}
      <datalist id="terms">
        {[11, 12, 24, 36, 48, 60].map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      <p role="status">{status}</p>
    </article>
  );
}
