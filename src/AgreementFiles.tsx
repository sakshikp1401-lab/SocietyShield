import { useEffect, useState } from "react";
import { useLanguage } from "./language";
import type { SupabaseClient } from "@supabase/supabase-js";
import { saveAndroidPdf } from "./androidPdf";
type Case = {
  id: string;
  name: string;
  society: string;
  unit: string;
  file: boolean;
  requested?: string;
  granted?: string;
  pending: boolean;
  access: boolean;
  review: boolean;
  ready: boolean;
};
export function AgreementFiles({
  db,
  sid,
  invite,
  resume,
}: {
  db: SupabaseClient;
  sid?: string;
  invite?: string;
  resume?: () => void;
}) {
  const lang = useLanguage(),
    t = (a: string, b: string, c: string) =>
      lang === "hi" ? b : lang === "mr" ? c : a;
  const [items, set] = useState<Case[]>(),
    [busy, wait] = useState(false),
    [msg, say] = useState("");
  async function load() {
    const r = await db.rpc("agreement_files", {
      scope_id: sid ?? null,
      item: invite ?? null,
    });
    if (r.error) {
      say(
        t(
          "Cannot open agreement details.",
          "समझौता नहीं खुला।",
          "करार उघडला नाही.",
        ),
      );
      return;
    }
    set(Array.isArray(r.data) ? r.data : []);
    if (location.hash === "#agreements")
      requestAnimationFrame(() =>
        document.getElementById("agreements")?.scrollIntoView(),
      );
  }
  useEffect(() => {
    void load();
  }, [sid, invite, db]);
  async function action(item: Case, op: string, value?: string | File) {
    wait(true);
    say("");
    try {
      let text: string | null = null;
      if (value instanceof File) {
        if (value.size > 5242880 || !value.size) throw Error();
        text = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(",")[1]);
          reader.onerror = () => reject();
          reader.readAsDataURL(value);
        });
      } else text = value || null;
      const { data, error } = await db.rpc("agreement_files", {
        scope_id: sid ?? null,
        item: item.id,
        action: op,
        value_text: text,
      });
      if (error) throw Error();
      if (op === "download") {
        if (saveAndroidPdf(data)) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], {
            type: "application/pdf",
          }),
        );
        a.download = "Rental-agreement.pdf";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        return;
      }
      await load();
      say(t("Saved.", "सहेजा गया।", "जतन केले."));
      if (op === "upload" && resume) resume();
    } catch {
      say(
        t(
          "Unable to save or open. Check the PDF, dates and your access.",
          "फ़ाइल, तारीख और अनुमति जाँचें।",
          "फाइल, तारीख आणि परवानगी तपासा.",
        ),
      );
    } finally {
      wait(false);
    }
  }
  if (!items?.length && !msg && !invite) return null;
  const dateLimit = (offset: number) =>
    new Date(Date.now() + 19800000 + offset * 86400000)
      .toISOString()
      .slice(0, 10);
  return (
    <article className="rental" id="agreements">
      <h2>
        {t(
          "Rental agreement documents",
          "किराया समझौते के दस्तावेज़",
          "भाडे कराराची कागदपत्रे",
        )}
      </h2>
      {invite && (
        <p>
          {t(
            "Before joining, upload your agreement or get extra time from the committee.",
            "जुड़ने से पहले समझौता अपलोड करें या समिति से समय माँगें।",
            "सहभागी होण्यापूर्वी करार अपलोड करा किंवा समितीकडून मुदतवाढ घ्या.",
          )}
        </p>
      )}
      {items?.map((row) => (
        <details key={row.id} open={items.length === 1 || !!row.requested}>
          <summary>
            {row.society} · {row.unit} · {row.name} {row.file ? " ✓" : ""}
          </summary>
          {row.access && (
            <p>
              {t(
                "Only the tenant, renting owner and society admin can open this PDF.",
                "केवल किरायेदार, मकान मालिक और एडमिन यह PDF खोल सकते हैं।",
                "फक्त भाडेकरू, घरमालक आणि प्रशासक ही PDF उघडू शकतात.",
              )}
            </p>
          )}
          {row.file && row.access && (
            <button disabled={busy} onClick={() => action(row, "download")}>
              {t("Download agreement", "समझौता डाउनलोड करें", "करार डाउनलोड करा")}
            </button>
          )}
          {row.access && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const file = new FormData(e.currentTarget).get("file");
                if (
                  file instanceof File &&
                  (!row.file ||
                    confirm(
                      t(
                        "Replace the current PDF?",
                        "मौजूदा PDF बदलें?",
                        "सध्याची PDF बदलायची?",
                      ),
                    ))
                )
                  void action(row, "upload", file);
              }}
            >
              <label>
                PDF · 5 MB
                <input
                  required
                  type="file"
                  accept="application/pdf"
                  name="file"
                />
              </label>
              <button disabled={busy}>
                {row.file
                  ? t("Replace agreement", "समझौता बदलें", "करार बदला")
                  : t("Upload agreement", "समझौता अपलोड करें", "करार अपलोड करा")}
              </button>
            </form>
          )}
          {!row.file && row.granted && (
            <p>
              {t("Approved until", "स्वीकृत तिथि", "मंजूर मुदत")} · {row.granted}
            </p>
          )}
          {!row.file && row.requested && (
            <p>
              {t("Requested until", "अनुरोधित तिथि", "मागितलेली मुदत")} ·{" "}
              {row.requested}
            </p>
          )}
          {!row.file &&
            ((row.review && row.requested) ||
              (row.access && !row.requested)) && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void action(
                    row,
                    row.requested ? "approve" : "request",
                    String(new FormData(e.currentTarget).get("date")),
                  );
                }}
              >
                <label>
                  {t(
                    "Upload deadline",
                    "अपलोड की अंतिम तिथि",
                    "अपलोड करण्याची अंतिम तारीख",
                  )}
                  <input
                    name="date"
                    type="date"
                    min={dateLimit(1)}
                    max={dateLimit(90)}
                    defaultValue={row.requested || ""}
                    required
                  />
                </label>
                <button disabled={busy}>
                  {row.requested
                    ? t("Approve extra time", "समय स्वीकृत करें", "मुदतवाढ मंजूर करा")
                    : t("Request extra time", "अधिक समय माँगें", "मुदतवाढ मागा")}
                </button>
              </form>
            )}
        </details>
      ))}
      {resume && (
        <button disabled={busy} onClick={resume}>
          {t(
            "Check approval and join",
            "स्वीकृति जाँचें और जुड़ें",
            "मंजुरी तपासा आणि सहभागी व्हा",
          )}
        </button>
      )}
      <p role="status">{msg}</p>
    </article>
  );
}
