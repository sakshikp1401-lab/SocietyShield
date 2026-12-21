import { useState, useEffect, useRef } from "react";
import { useLanguage, tr } from "./language";
import type { SupabaseClient } from "@supabase/supabase-js";
type Post = {
  id: string;
  parent: string | null;
  body: string;
  name: string;
  created: string;
  options: string[] | null;
  attendance: boolean;
  responses: {
    mine: boolean;
    choice: number;
    people: number;
    reaction: string;
  }[];
};
export function Chat({ db, sid }: { db: SupabaseClient; sid: string }) {
  const lang = useLanguage(),
    t = (en: string, hi: string, mr: string) =>
      lang === "hi" ? hi : lang === "mr" ? mr : en;
  const [feed, set] = useState<Post[]>(),
    [mode, choose] = useState("message"),
    [reply, to] = useState(""),
    [busy, wait] = useState(false),
    [error, say] = useState(false);
  const raw = new URLSearchParams(location.search).get("notice") || "";
  const focus = /^[a-f0-9-]{36}$/.test(raw) ? raw : undefined;
  useEffect(() => {
    if (focus && feed?.length)
      document
        .getElementById("n-" + focus)
        ?.scrollIntoView({ block: "center" });
  }, [focus, Boolean(feed?.length)]);
  const seq = useRef(0);
  async function run(op = "list", payload: object = {}) {
    const n = ++seq.current;
    if (op !== "list") wait(true);
    const r = await db.rpc("community_chat", {
      sid,
      op,
      payload: { ...payload, focus },
    });
    if (n === seq.current) {
      say(!!r.error);
      if (!r.error) set(r.data);
    }
    if (op !== "list") wait(false);
    return !r.error;
  }
  useEffect(() => {
    void run();
    const id = setInterval(() => {
      if (!document.hidden && !busy) void run();
    }, 12000);
    return () => clearInterval(id);
  }, [sid, busy]);
  function bubble(p: Post) {
    const mine = p.responses.find((v) => v.mine);
    return (
      <div id={"n-" + p.id} className="bubble" key={p.id}>
        <b>{p.name || tr("Member")}</b>{" "}
        <small>{new Date(p.created).toLocaleString(lang + "-IN")}</small>
        <p className="whitespace-pre-wrap">{p.body}</p>
        {p.options && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              await run("vote", {
                id: p.id,
                choice: Number(f.get("choice")),
                people: Number(f.get("people")),
              });
            }}
          >
            {p.options.map((option, i) => (
              <label key={option} className="pick">
                <input
                  type="radio"
                  name="choice"
                  required
                  value={i + 1}
                  defaultChecked={mine?.choice === i + 1}
                />
                {p.attendance
                  ? [
                      t("Yes", "हाँ", "होय"),
                      t("No", "नहीं", "नाही"),
                      t("Maybe", "शायद", "कदाचित"),
                    ][i]
                  : option}
                <strong>
                  {p.responses.filter((v) => v.choice === i + 1).length}
                </strong>
              </label>
            ))}
            {p.attendance && (
              <>
                <label>
                  {t(
                    "If yes, how many including you?",
                    "हाँ तो आपके सहित कितने?",
                    "होय असल्यास तुमच्यासह किती?",
                  )}
                  <input
                    type="number"
                    min="1"
                    max="100"
                    name="people"
                    defaultValue={mine?.people || 1}
                  />
                </label>
                <b>
                  {t("Coming", "आ रहे हैं", "येणार आहेत")} ·{" "}
                  {p.responses.reduce((sum, v) => sum + v.people, 0)}
                </b>
              </>
            )}
            <button disabled={busy}>
              {mine?.choice
                ? t("Update vote", "मत बदलें", "मत बदला")
                : t("Vote", "मत दें", "मत द्या")}
            </button>
          </form>
        )}
        <div className="reactions">
          {["👍", "❤️", "🎉", "🙏", "😂"].map((icon) => (
            <button
              disabled={busy}
              key={icon}
              aria-pressed={mine?.reaction === icon}
              onClick={() => run("react", { id: p.id, reaction: icon })}
            >
              {icon}{" "}
              {p.responses.filter((v) => v.reaction === icon).length || ""}
            </button>
          ))}
          {!p.parent && (
            <button onClick={() => to(reply === p.id ? "" : p.id)}>
              {t("Reply", "उत्तर दें", "उत्तर द्या")}
            </button>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="conversation">
      <article>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              f = new FormData(form);
            if (
              await run("post", {
                body: f.get("body"),
                attendance: mode === "party",
                options:
                  mode === "poll"
                    ? String(f.get("options"))
                        .split("\n")
                        .map((x) => x.trim())
                        .filter(Boolean)
                    : undefined,
              })
            ) {
              form.reset();
              choose("message");
            }
          }}
        >
          <select
            aria-label={t("Post type", "प्रकार", "प्रकार")}
            value={mode}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="message">{t("Message", "संदेश", "संदेश")}</option>
            <option value="party">
              {t("Attendance poll", "उपस्थिति सर्वेक्षण", "उपस्थिती सर्वेक्षण")}
            </option>
            <option value="poll">
              {t("Custom poll", "अपना सर्वेक्षण", "स्वतःचे सर्वेक्षण")}
            </option>
          </select>
          <textarea
            required
            maxLength={2000}
            name="body"
            placeholder={t(
              "Ask your neighbours…",
              "पड़ोसियों से पूछें…",
              "शेजाऱ्यांना विचारा…",
            )}
          />
          {mode === "poll" && (
            <label>
              {t(
                "2–8 different options, one per line",
                "2–8 अलग विकल्प, हर पंक्ति में एक",
                "२–८ वेगवेगळे पर्याय, प्रत्येक ओळीत एक",
              )}
              <textarea name="options" required />
            </label>
          )}
          <button disabled={busy}>
            {t("Post to society", "सोसाइटी में भेजें", "सोसायटीत पाठवा")}
          </button>
        </form>
      </article>
      {error && (
        <p role="alert">
          {t(
            "Unable to load or save. Check your input and retry.",
            "फ़ॉर्म जाँचकर दोबारा प्रयास करें।",
            "माहिती तपासून पुन्हा प्रयत्न करा.",
          )}
        </p>
      )}
      {feed?.length === 0 && (
        <p>
          {t(
            "Start the first conversation.",
            "पहली बातचीत शुरू करें।",
            "पहिला संवाद सुरू करा.",
          )}
        </p>
      )}
      {feed
        ?.filter((p) => !p.parent)
        .reverse()
        .map((p) => (
          <article key={p.id}>
            {bubble(p)}
            <div className="replies">
              {feed.filter((c) => c.parent === p.id).map(bubble)}
            </div>
            {reply === p.id && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (
                    await run("post", {
                      id: p.id,
                      body: new FormData(e.currentTarget).get("body"),
                    })
                  )
                    to("");
                }}
              >
                <textarea name="body" required maxLength={2000} autoFocus />
                <button disabled={busy}>
                  {t("Send reply", "उत्तर भेजें", "उत्तर पाठवा")}
                </button>
              </form>
            )}
          </article>
        ))}
    </div>
  );
}
