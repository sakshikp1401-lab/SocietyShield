import {
  tr,
  hindi,
  hiStages,
  Language,
  useLanguage,
  workspaceUrl,
} from "./language";
import { useState, useEffect, type ReactNode, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AlertCircle, Copy, Share2 } from "lucide-react";
import {
  displayDate,
  today,
  status,
  type Version,
  type Update,
} from "./records";
import { example, type Participation } from "./participation";
import "./dashboard.css";

type Snapshot = { complete: number; delayed: number; date: string };
type Share = {
  complete: number;
  delayed: number;
  id: string;
  expires_at: string;
  created_at: string;
};
type Item = {
  id: string;
  title: string;
  body: string;
  kind: string;
  created_at: string;
  evidence?: string;
  parent?: string;
  due?: string;
};
export const labels: Record<string, string> = {
  Timeline: "कालरेषा",
  "Document vault": "कागदपत्रे",
  "Activity log": "नोंदवही",
  "Compare offers": "प्रस्ताव तुलना",
  Questions: "प्रश्न",
  "Meeting & consent": "सभा व संमती",
  "Promise vs Progress": "आश्वासने व प्रगती",
  Notices: "सूचना",
  Share: "स्थिती शेअर करा",
  Delayed: "विलंब",
  Overdue: "मुदत उलटली",
  Planned: "नियोजित",
  Completed: "पूर्ण",
  "In progress": "काम सुरू",
  "Not scheduled": "तारीख ठरलेली नाही",
  Promise: "आश्वासन",
  Contract: "करार",
  Reported: "नोंदवलेली प्रगती",
  Verified: "पडताळणीचा पुरावा",
  Notice: "सूचना",
};
export const stageMr = [
  "प्राथमिक विशेष सर्वसाधारण सभा",
  "वास्तुविशारद किंवा प्रकल्प सल्लागार",
  "प्रकल्प अहवाल व सभासदांच्या सूचना",
  "निविदा तयार करणे व मागवणे",
  "निविदा जाहीर करणे व तपासणी",
  "विकासक निवड सभा",
  "विकास करार",
  "पूर्णत्व व ताबा",
];
const sample: Item[] = [
  {
    id: "n",
    title: "Tender review update",
    kind: "Notice",
    body: "The committee has requested written clarification on the bank guarantee.",
    created_at: "2026-12-14",
    evidence: "v2",
  },
  {
    id: "p",
    title: "Written bank guarantee details",
    kind: "Promise",
    body: "A written clarification was requested before the next review.",
    created_at: "2026-12-09",
    evidence: "v1",
    due: "2026-12-12",
  },
  {
    id: "u",
    title: "Follow-up",
    kind: "Reported",
    body: "The request is recorded in the revised minutes. A written response is still pending.",
    created_at: "2026-12-14",
    evidence: "v2",
    parent: "p",
  },
];
export function summary(s: Snapshot, mr: boolean) {
  if (hindi())
    return (
      "सोसायटीशील्ड · पुनर्विकास · " +
      displayDate(s.date) +
      " · 8 में से " +
      s.complete +
      " चरण पूरे · विलंबित चरण " +
      s.delayed
    );
  return mr
    ? "सोसायटीशील्ड · पुनर्विकास · " +
        displayDate(s.date) +
        " · ८ पैकी " +
        s.complete +
        " टप्पे पूर्ण · विलंबित टप्पे " +
        s.delayed
    : "SocietyShield · Redevelopment · " +
        displayDate(s.date) +
        " · " +
        s.complete +
        " of 8 stages complete · " +
        s.delayed +
        " delayed or overdue";
}
export function PublicStatus({
  db,
  token,
}: {
  db: SupabaseClient | null;
  token: string;
}) {
  const [snapshot, set] = useState<Snapshot | null | undefined>();
  useEffect(() => {
    if (!db) {
      set(null);
      return;
    }
    void db.rpc("open_status", { token }).then(({ data }) => set(data ?? null));
  }, [db, token]);
  return (
    <main>
      <article>
        <small>{tr("SocietyShield · Read-only snapshot")}</small>
        <h2>
          {snapshot
            ? summary(snapshot, false)
            : snapshot === undefined
              ? tr("Loading…")
              : tr("Link unavailable or expired")}
        </h2>
        {snapshot && !hindi() && <p>{summary(snapshot, true)}</p>}
      </article>
    </main>
  );
}
type Props = {
  sid?: string;
  db?: SupabaseClient;
  staff: boolean;
  docs: Version[];
  latest: (Update | undefined)[];
  tab: number;
  mr: boolean;
  go: (tab: number) => void;
  link: (v?: Version) => ReactNode;
  reload: number;
};
export default function Board({
  sid,
  db,
  staff,
  docs,
  latest,
  tab,
  mr,
  go,
  link,
  reload,
}: Props) {
  const [items, set] = useState<Item[]>(db ? [] : sample);
  const [p, participate] = useState<Participation | undefined>(
    db ? undefined : example,
  );
  const [links, list] = useState<Share[]>([]);
  const [msg, say] = useState("");
  const [kind, choose] = useState("Promise");
  const [busy, wait] = useState(false);
  const [revision, bump] = useState(0);
  const t = (en: string, ma: string) => (mr ? ma : tr(en));
  const label = (s: string) => (mr ? labels[s] || s : tr(s));
  useEffect(() => {
    if (!db) return;
    let alive = true;
    async function load() {
      const [a, b, c] = await Promise.all([
        db!
          .from("board_entries")
          .select("*")
          .eq("society_id", sid)
          .order("created_at", { ascending: false }),
        db!.rpc("participation", { sid }),
        staff
          ? db!.rpc("status_links", { sid, op: "list", token: null })
          : null,
      ]);
      if (!alive) return;
      set(a.data ?? []);
      participate(b.data ?? undefined);
      list(c?.data ?? []);
      if (a.error || b.error || c?.error)
        say("Some records could not be loaded. Refresh to retry.");
    }
    void load();
    return () => {
      alive = false;
    };
  }, [db, sid, reload, revision, staff]);
  useEffect(() => say(""), [tab]);
  const notices = items.filter((i) => i.kind === "Notice");
  const goals = items.filter((i) => ["Promise", "Contract"].includes(i.kind));
  const updates = (g: Item) => items.filter((i) => i.parent === g.id);
  const delayed = latest.filter((u) =>
    ["Delayed", "Overdue"].includes(status(u)),
  ).length;
  const complete = latest.filter((u) => u?.actual).length;
  const alerts: [number, number, string][] = [
    [delayed, 0, t("Delayed or overdue stages", "विलंबित टप्पे")],
    [
      latest.filter((u) => u && !u.evidence).length,
      0,
      t("Stages without evidence", "पुरावा नसलेले टप्पे"),
    ],
    [
      p?.offers.filter((o) => !o.guarantee).length ?? 0,
      3,
      t("Missing bank guarantees", "बँक हमीचा तपशील नाही"),
    ],
    [
      p?.questions.filter((q) => !q.answer).length ?? 0,
      4,
      t("Unanswered questions in your view", "अनुत्तरित प्रश्न"),
    ],
    [
      goals.filter(
        (g) =>
          g.due &&
          g.due < today() &&
          !updates(g).some((u) => u.kind === "Verified"),
      ).length,
      6,
      t("Past due without verification", "मुदतीनंतरही पडताळणी बाकी"),
    ],
  ];
  const info = summary({ complete, delayed, date: today() }, mr);
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      say(t("Copied", "कॉपी झाले"));
    } catch {
      say(text);
    }
  }
  async function share(op: string, token: string | null = null) {
    if (!db) return;
    wait(true);
    const { data, error } = await db.rpc("status_links", { sid, op, token });
    wait(false);
    if (error) say(error.message);
    else {
      list(data);
      say(op === "create" ? tr("Snapshot created.") : tr("Link revoked."));
    }
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!db) return;
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form));
    wait(true);
    const { error } = await db.from("board_entries").insert({
      society_id: sid,
      kind: tab === 7 ? "Notice" : kind,
      title: f.title,
      body: f.body,
      parent: f.parent || null,
      evidence: f.evidence || null,
      due: f.due || null,
    });
    wait(false);
    if (error) return say(error.message);
    form.reset();
    choose("Promise");
    bump((v) => v + 1);
    say(t("Published to members", "सभासदांसाठी प्रकाशित"));
  }
  const progress = ["Reported", "Verified"].includes(kind) && tab === 6;
  const evidence = (i: Item) => link(docs.find((v) => v.id === i.evidence));
  return (
    <section className="board" lang={mr ? "mr" : hindi() ? "hi" : "en"}>
      {msg && <p role="status">{tr(msg)}</p>}
      {tab === 0 && (
        <>
          <div className="tiles">
            {[
              [3, p?.offers.length, "Developer offers", "विकासकांचे प्रस्ताव"],
              [
                4,
                p?.questions.filter((q) => !q.answer).length,
                "Open questions",
                "अनुत्तरित प्रश्न",
              ],
              [5, p?.meetings[0]?.consents, "Consent files", "संमतीपत्रे"],
              [7, notices.length, "Notices", "सूचना"],
            ].map(([i, n, en, ma]) => (
              <button key={String(i)} onClick={() => go(Number(i))}>
                <b>{n ?? "—"}</b>
                {t(String(en), String(ma))}
              </button>
            ))}
          </div>
          <div className="alerts">
            <small>
              <AlertCircle size={18} />
              {t("Items to review", "तपासणीसाठी मुद्दे")}
            </small>
            {alerts
              .filter(([n]) => n)
              .map(([n, i, text]) => (
                <button
                  key={text}
                  onClick={() => {
                    go(i);
                    if (!i) document.querySelector(".entry")?.scrollIntoView();
                  }}
                >
                  {n} · {text}
                </button>
              ))}
            {!alerts.some(([n]) => n) && p && (
              <span>
                {t("No flags in available records", "उपलब्ध नोंदींमध्ये सूचना नाहीत")}
              </span>
            )}
          </div>
        </>
      )}
      {(tab === 6 || tab === 7) && (
        <>
          <h2>
            {label(tab === 6 ? tr("Promise vs Progress") : tr("Notices"))}
          </h2>
          {staff && (
            <details>
              <summary>
                {tab === 7
                  ? tr("Publish notice")
                  : tr("Record commitment or progress")}
              </summary>
              <form onSubmit={save}>
                {tab === 6 && (
                  <label>
                    {tr("Record type")}
                    <select
                      value={kind}
                      onChange={(e) => choose(e.target.value)}
                    >
                      {["Promise", "Contract", "Reported", "Verified"].map(
                        (k) => (
                          <option key={k} value={k}>
                            {k === "Verified"
                              ? tr("Independent verification recorded")
                              : k}
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                )}
                {progress && (
                  <label>
                    {tr("Related commitment")}
                    <select name="parent" required>
                      <option value="">{tr("Select commitment")}</option>
                      {goals.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.title} · {displayDate(g.created_at)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  {tr("Title")}
                  <input name="title" required maxLength={120} />
                </label>
                <label>
                  {tr("Details")}
                  <input name="body" required maxLength={1000} />
                </label>
                {!progress && tab === 6 && (
                  <label>
                    {tr("Target date")}
                    <input type="date" name="due" />
                  </label>
                )}
                <label>
                  {tr("Member-visible supporting document")}
                  <select
                    name="evidence"
                    required={
                      tab === 6 && ["Verified", "Contract"].includes(kind)
                    }
                  >
                    <option value="">{tr("Select version")}</option>
                    {docs
                      .filter((d) => !d.restricted)
                      .map((d) => (
                        <option value={d.id} key={d.id}>
                          {d.title} · v{d.revision}
                        </option>
                      ))}
                  </select>
                </label>
                <p>
                  {tr(
                    "All members can read this entry. For independent verification, cite the signed third-party report. SocietyShield does not verify it.",
                  )}
                </p>
                <button disabled={busy}>{tr("Publish")}</button>
              </form>
            </details>
          )}
          {(tab === 6 ? goals : notices).map((g) => (
            <article key={g.id}>
              <small>
                {label(g.kind)} · {displayDate(g.created_at)}
              </small>
              <h2>{g.title}</h2>
              <p>{g.body}</p>
              {g.due && (
                <b>
                  {t("Target", "लक्ष्य")} · {displayDate(g.due)}
                </b>
              )}
              {evidence(g)}
              {tab === 6 && (
                <div className="steps">
                  <h3>{t("Recorded progress", "नोंदवलेली प्रगती")}</h3>
                  {!updates(g).length && (
                    <p>{t("No updates recorded", "अद्याप नोंद नाही")}</p>
                  )}
                  {updates(g).map((u) => (
                    <div key={u.id}>
                      <small>
                        {label(u.kind)} · {displayDate(u.created_at)}
                      </small>
                      <b>{u.title}</b>
                      <p>{u.body}</p>
                      {evidence(u)}
                    </div>
                  ))}
                </div>
              )}
            </article>
          ))}
          {!(tab === 6 ? goals : notices).length && (
            <p>{t("No entries yet", "अद्याप नोंद नाही")}</p>
          )}
        </>
      )}
      {tab === 8 && (
        <article>
          <small>{t("Read-only status", "केवळ वाचनासाठी स्थिती")}</small>
          <h2>{info}</h2>
          <p>
            {t(
              "Only these counts and the date are shared. Copied text cannot be revoked.",
              "फक्त संख्या आणि तारीख शेअर होईल. कॉपी केलेला मजकूर मागे घेता येणार नाही.",
            )}
          </p>
          <div className="actions">
            <button onClick={() => copy(info)}>
              <Copy size={16} />
              {t("Copy summary", "सारांश कॉपी करा")}
            </button>
            <a
              target="_blank"
              rel="noreferrer"
              href={"https://wa.me/?text=" + encodeURIComponent(info)}
            >
              WhatsApp
            </a>
            {staff && (
              <button disabled={busy} onClick={() => share("create")}>
                <Share2 size={16} />
                {tr("Create 7-day link")}
              </button>
            )}
          </div>
          {staff && location.hostname === "localhost" && (
            <p>
              {tr(
                "Local links work on this computer only. Share the summary text until deployment.",
              )}
            </p>
          )}
          {links.map((l) => (
            <div key={l.id} className="person">
              {summary({ ...l, date: l.created_at }, mr)} {tr("· Expires")}{" "}
              {displayDate(l.expires_at)}
              <div className="actions">
                <button
                  onClick={() => copy(workspaceUrl() + "?status=" + l.id)}
                >
                  {tr("Copy link")}
                </button>
                <button disabled={busy} onClick={() => share("revoke", l.id)}>
                  {tr("Revoke")}
                </button>
              </div>
            </div>
          ))}
        </article>
      )}
    </section>
  );
}
