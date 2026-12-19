import {
  tr,
  hindi,
  hiStages,
  Language,
  useLanguage,
  workspaceUrl,
} from "./language";
import { useEffect, useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import ParticipationPanel from "./ParticipationPanel";
import Tour, { route } from "./Tour";
import Board, { labels, stageMr } from "./Board";
import { saveAndroidPdf } from "./androidPdf";
import { ChartNoAxesCombined, Megaphone, Share2 } from "lucide-react";
import { sampleOffers } from "./participation";
import { Columns3, MessagesSquare, ClipboardCheck } from "lucide-react";
import {
  Check,
  Clock3,
  Download,
  FileText,
  History,
  ListChecks,
  RefreshCw,
} from "lucide-react";
import {
  stages,
  status,
  today,
  displayDate,
  titleOf,
  sampleDocs,
  sampleUpdates,
  type Version,
  type Update,
} from "./records";

const order =
  "https://gr.maharashtra.gov.in/Site/Upload/Government%20Resolutions/Marathi/202609301657141847.pdf";
const tabs = [
  "Timeline",
  "Document vault",
  "Activity log",
  "Compare offers",
  "Questions",
  "Meeting & consent",
  "Promise vs Progress",
  "Notices",
  "Share",
];
const icons = [
  ListChecks,
  FileText,
  History,
  Columns3,
  MessagesSquare,
  ClipboardCheck,
  ChartNoAxesCombined,
  Megaphone,
  Share2,
];
type Props = {
  db?: SupabaseClient;
  sid?: string;
  role?: string;
  guided?: boolean;
  basic?: boolean;
  workspace?: boolean;
};
export default function Project({
  db,
  sid,
  role,
  basic = false,
  workspace = false,
  guided = false,
}: Props) {
  const staff = !!db && (role === "committee" || role === "admin");
  const [tab, change] = useState(basic ? 1 : guided ? route[0].tab : 0);
  const [step, setStep] = useState(guided ? 0 : -1);
  function move(index: number) {
    setStep(index);
    change(route[index]?.tab ?? 0);
    say("");
    requestAnimationFrame(() =>
      document
        .querySelector(index < 0 ? ".project" : ".tour")
        ?.scrollIntoView({ block: "start" }),
    );
  }
  const locale = useLanguage();
  const mr = locale === "mr";
  const [docs, setDocs] = useState<Version[]>(
    db ? [] : [...sampleDocs, ...sampleOffers],
  );
  const [events, setEvents] = useState<Update[]>(db ? [] : sampleUpdates);
  const [busy, working] = useState(!!db);
  const [reload, refresh] = useState(0);
  const [msg, say] = useState("");
  const [edit, choose] = useState("");
  const [search, filter] = useState("");
  const [category, select] = useState("");
  const [state, progress] = useState("Planned");
  useEffect(() => {
    if (!db || !sid) return;
    let active = true;
    async function read(table: string) {
      const all = [];
      for (let start = 0; ; start += 250) {
        const { data, error } = await db!
          .from(table)
          .select("*")
          .eq("society_id", sid)
          .order("created_at", { ascending: false })
          .order("id")
          .range(start, start + 249);
        if (error) throw Error(error.message);
        all.push(...data);
        if (data.length < 250) return all;
      }
    }
    working(true);
    Promise.all([read("vault_versions"), read("stage_updates")])
      .then(([v, u]) => {
        if (active) {
          setDocs(v);
          setEvents(u);
        }
      })
      .catch(() => {
        if (active) {
          setDocs([]);
          setEvents([]);
          say("Unable to load records. Refresh to retry.");
        }
      })
      .finally(() => {
        if (active) working(false);
      });
    return () => {
      active = false;
    };
  }, [db, sid, reload]);
  const latest = stages.map(([id]) => events.find((e) => e.stage === id));
  const complete = latest.filter((e) => e?.actual).length;
  const delays = latest.filter((e) =>
    ["Overdue", "Delayed"].includes(status(e)),
  ).length;
  const heads = docs.filter(
    (v, i) =>
      docs.findIndex((other) => other.document_id === v.document_id) === i,
  );
  const visible = heads.filter(
    (v) =>
      (!category || category === v.category) &&
      v.title.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const active = docs.find((v) => v.id === edit);
  const prior = events.find((u) => u.stage === edit);
  const log = [...docs, ...events].sort((a, b) =>
    b.created_at.localeCompare(a.created_at),
  );
  async function download(v: Version) {
    try {
      let file = new Blob(
        [v.title + " · Fictional sample v" + v.revision + "\n" + v.note],
        { type: "text/plain" },
      );
      if (db) {
        const { data, error } = await db.rpc("fetch_pdf", { vid: v.id });
        if (error || !data) throw Error();
        if (saveAndroidPdf(data)) return;
        file = new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], {
          type: "application/pdf",
        });
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = v.title + "-v" + v.revision + (db ? ".pdf" : ".txt");
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch {
      say("Download failed. Refresh and check your access.");
    }
  }
  function link(v?: Version) {
    return (
      v && (
        <button className="paper" onClick={() => download(v)}>
          <Download size={16} />
          {v.title} · v{v.revision}
        </button>
      )
    );
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!db || busy) return;
    const values = Object.fromEntries(new FormData(e.currentTarget));
    working(true);
    say("");
    try {
      let result;
      if (tab === 1) {
        const file = values.file as File;
        if (file.size > 5242880 || (await file.slice(0, 5).text()) !== "%PDF-")
          throw Error("Choose a PDF up to 5 MB.");
        const bytes = new Uint8Array(await file.arrayBuffer());
        let raw = "";
        for (let i = 0; i < bytes.length; i += 16384)
          raw += String.fromCharCode(...bytes.subarray(i, i + 16384));
        result = await db.rpc("publish_pdf", {
          sid,
          previous: active?.id ?? null,
          label: values.label ?? null,
          kind: values.kind ?? null,
          staff_only: values.audience === "staff",
          summary: values.summary,
          payload: btoa(raw),
        });
      } else {
        result = await db.rpc("post_stage", {
          sid,
          step: edit,
          progress: state,
          due: values.due,
          finished: values.finished || null,
          explanation: values.explanation || null,
          summary: values.summary,
          attachment: values.attachment || null,
        });
      }
      if (result.error)
        throw Error(
          result.error.code === "23505"
            ? tr("A newer revision exists. Refresh before uploading again.")
            : result.error.message,
        );
      choose("");
      say("Published successfully.");
      refresh((n) => n + 1);
    } catch (err) {
      say(
        err instanceof Error
          ? err.message
          : tr("Unable to save. Please retry."),
      );
      working(false);
    }
  }
  const categories = ["Minutes", "Tender", "Report", "Agreement", "Other"];
  return (
    <section className="project">
      <div className="bar">
        {basic ? (
          <h2>{tr("Society records")}</h2>
        ) : (
          <>
            <div>
              <small>
                {mr
                  ? "पुनर्विकास · विकासक पद्धत"
                  : tr("REDEVELOPMENT · DEVELOPER ROUTE")}
              </small>
              <h2>
                {mr
                  ? "८ पैकी " + complete + " टप्पे पूर्ण"
                  : hindi()
                    ? "8 में से " + complete + " चरण पूरे"
                    : complete +
                      " of 8 stages complete · " +
                      (8 - complete) +
                      " remaining"}
              </h2>
              <progress
                max={8}
                value={complete}
                aria-label={tr("Stages completed")}
              />
            </div>
            <span>
              {mr
                ? delays + " विलंबित टप्पे · " + heads.length + " कागदपत्रे"
                : hindi()
                  ? delays + " विलंबित चरण · " + heads.length + " दस्तावेज़"
                  : hindi()
                    ? delays + " विलंबित चरण · " + heads.length + " दस्तावेज़"
                    : delays +
                      " delayed or overdue · " +
                      heads.length +
                      " documents"}
            </span>
          </>
        )}{" "}
        {(guided || !db) && <Language />}
        {guided && step < 0 && (
          <button onClick={() => move(0)}>
            {mr ? "फेरफटका" : tr("Start tour")}
          </button>
        )}
        {db && (
          <button
            disabled={busy}
            aria-label={tr("Refresh records")}
            onClick={() => {
              choose("");
              say("");
              refresh((n) => n + 1);
            }}
          >
            <RefreshCw size={17} />
          </button>
        )}
      </div>
      <nav>
        {tabs.map((label, i) => {
          if (basic && i !== 1 && i !== 2) return null;
          if (workspace && !basic && [1, 2, 7].includes(i)) return null;
          const Icon = icons[i];
          return (
            <button
              key={label}
              aria-pressed={tab === i}
              onClick={() => {
                change(i);
                setStep(-1);
                choose("");
                say("");
              }}
            >
              <Icon size={18} />
              {mr ? labels[label] : tr(label)}
            </button>
          );
        })}
      </nav>
      {guided && step >= 0 && <Tour index={step} mr={mr} move={move} />}
      <div role="status">{busy ? tr("Working…") : msg}</div>
      {!basic && !busy && (
        <Board
          db={db}
          sid={sid}
          staff={staff}
          docs={docs}
          latest={latest}
          tab={tab}
          mr={mr}
          go={(i) => {
            if (workspace && [1, 2, 7].includes(i)) {
              location.assign(
                "?page=" + (i === 7 ? "announcements" : "documents"),
              );
              return;
            }
            change(i);
            choose("");
            say("");
          }}
          link={link}
          reload={reload}
        />
      )}
      {tab >= 3 && tab <= 5 && (
        <ParticipationPanel
          simulate={guided}
          mr={mr}
          key={tab + "-" + reload}
          tab={tab}
          db={db}
          sid={sid}
          staff={staff}
          docs={docs}
          link={link}
        />
      )}
      {edit && staff && (
        <article>
          <h2>
            {tab === 0
              ? titleOf(edit)
              : active
                ? "New revision · " + active.title
                : tr("Add a document")}
          </h2>
          <form key={edit} onSubmit={save}>
            {tab === 0 ? (
              <>
                <label>
                  {tr("Status")}
                  <select
                    value={state}
                    onChange={(e) => progress(e.target.value)}
                  >
                    {["Planned", "In progress", "Delayed", "Completed"].map(
                      (s) => (
                        <option value={s} key={s}>
                          {tr(s)}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <label>
                  {tr("Expected date")}
                  <input
                    type="date"
                    name="due"
                    required
                    defaultValue={prior?.expected}
                  />
                </label>
                {state === "Completed" && (
                  <label>
                    {tr("Actual completion")}
                    <input
                      type="date"
                      name="finished"
                      max={today()}
                      required
                      defaultValue={prior?.actual ?? ""}
                    />
                  </label>
                )}
                <label>
                  {tr(
                    "Reason for delay (required for delayed or late completion)",
                  )}
                  <input
                    name="explanation"
                    required={state === "Delayed"}
                    defaultValue={prior?.reason ?? ""}
                    maxLength={500}
                  />
                </label>
                <label>
                  {tr("Supporting version")}
                  <select
                    name="attachment"
                    defaultValue={prior?.evidence ?? ""}
                  >
                    <option value="">{tr("No attachment")}</option>
                    {docs
                      .filter((v) => !v.restricted)
                      .map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.title} · v{v.revision}
                        </option>
                      ))}
                  </select>
                </label>
              </>
            ) : (
              <>
                {!active && (
                  <>
                    <label>
                      {tr("Title")}
                      <input name="label" maxLength={120} required />
                    </label>
                    <label>
                      {tr("Category")}
                      <select name="kind">
                        {categories.map((c) => (
                          <option key={c} value={c}>
                            {tr(c)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      {tr("Access")}
                      <select name="audience">
                        <option value="staff">
                          {tr("Admin and committee only")}
                        </option>
                        <option value="members">
                          {tr("All society members")}
                        </option>
                      </select>
                    </label>
                  </>
                )}
                <label>
                  {tr("PDF up to 5 MB")}
                  <input
                    type="file"
                    name="file"
                    accept="application/pdf"
                    required
                  />
                </label>
              </>
            )}
            <label>
              {tr("Update summary")}
              <input name="summary" required maxLength={500} />
            </label>
            <p>
              {tab === 0 || (active && !active.restricted)
                ? tr("All society members can read this update.")
                : active
                  ? tr("Committee and admin only.")
                  : tr("Check access before publishing.")}{" "}
              {tr("History is retained.")}
            </p>
            <div className="flex gap-3">
              <button disabled={busy}>{tr("Publish")}</button>
              <button type="button" className="link" onClick={() => choose("")}>
                {tr("Cancel")}
              </button>
            </div>
          </form>
        </article>
      )}
      {tab === 0 && (
        <>
          <p>
            {mr
              ? "तारखा सोसायटीने नोंदवल्या आहेत. दुवे ३० सप्टेंबर २०२६ च्या महाराष्ट्र शासन आदेशातील पानांकडे नेतात. ही माहिती कायदेशीर पूर्ततेचे प्रमाणपत्र नाही."
              : hindi()
                ? "तिथियाँ सोसायटी ने दर्ज की हैं। ये लिंक 30 सितंबर 2026 के महाराष्ट्र शासन आदेश के हैं। यह कानूनी अनुपालन का प्रमाण नहीं है।"
                : tr(
                    "Dates are entered by the society. Page links open the Maharashtra order of 30 September 2026. This tracker does not certify compliance.",
                  )}
          </p>
          {stages.map(([id, title, page], i) => {
            const u = latest[i],
              s = status(u);
            return (
              <div className="entry" key={id}>
                <span className="number">
                  {u?.actual ? <Check size={18} /> : i + 1}
                </span>
                <div>
                  <b>{mr ? stageMr[i] : hindi() ? hiStages[i] : title}</b>{" "}
                  <a
                    href={order + "#page=" + page}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {mr ? "आदेश पृ." : tr("Order p.")} {page}
                  </a>
                  {u && (
                    <>
                      <p>
                        {mr ? "अपेक्षित" : tr("Expected")}{" "}
                        {displayDate(u.expected)}{" "}
                        {u.actual &&
                          (mr ? " · पूर्ण " : tr("· Completed")) +
                            displayDate(u.actual)}
                      </p>
                      <div>{u.note}</div>
                      {u.reason && <p className="reason">{u.reason}</p>}
                      {link(docs.find((v) => v.id === u.evidence))}
                    </>
                  )}
                </div>
                <div>
                  <span
                    className={
                      "badge " +
                      (s === "Delayed" || s === "Overdue"
                        ? "late"
                        : u?.actual
                          ? "done"
                          : "")
                    }
                  >
                    {mr ? labels[s] : tr(s)}
                  </span>
                  {staff && (
                    <button
                      className="paper"
                      onClick={() => {
                        choose(id);
                        progress(u?.state ?? "Planned");
                        window.scrollTo(
                          0,
                          document
                            .querySelector(".project")!
                            .getBoundingClientRect().top + window.scrollY,
                        );
                      }}
                    >
                      {tr("Update")}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </>
      )}
      {tab === 1 && (
        <>
          <div className="bar">
            <input
              placeholder={mr ? "कागदपत्र शोधा" : tr("Search document titles")}
              aria-label={tr("Search document titles")}
              value={search}
              onChange={(e) => filter(e.target.value)}
            />
            <select
              aria-label={tr("Filter category")}
              value={category}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">
                {mr ? "सर्व प्रकार" : tr("All categories")}
              </option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {tr(c)}
                </option>
              ))}
            </select>
            {staff && (
              <button onClick={() => choose("new")}>
                {tr("Add document")}
              </button>
            )}
          </div>
          {!visible.length && !busy && <p>{tr("No matching documents.")}</p>}
          {visible.map((v) => (
            <article key={v.id}>
              <small>
                {tr(v.category)} ·{" "}
                {v.restricted
                  ? mr
                    ? "समिती व प्रशासक"
                    : tr("Committee and admin")
                  : mr
                    ? "सर्व सभासद"
                    : tr("All members")}
              </small>
              <h2>{v.title}</h2>
              {link(v)}
              <p>
                {displayDate(v.created_at)} · {v.note}
              </p>
              <details>
                <summary>
                  {mr ? "आवृत्ती इतिहास" : tr("Version history")} ({v.revision})
                </summary>
                {docs
                  .filter((d) => d.document_id === v.document_id)
                  .map((d) => (
                    <div key={d.id}>
                      {link(d)}
                      {displayDate(d.created_at)} · {d.note}
                    </div>
                  ))}
              </details>
              {staff && (
                <button
                  className="paper"
                  onClick={() => {
                    choose(v.id);
                    document.querySelector(".project")?.scrollIntoView();
                  }}
                >
                  {tr("Upload new version")}
                </button>
              )}
            </article>
          ))}
        </>
      )}
      {tab === 2 && (
        <>
          {!log.length && !busy && <p>{tr("No updates yet.")}</p>}
          {log.map((item) => (
            <div className="entry" key={item.id}>
              <Clock3 size={20} />
              <div>
                <small>
                  {displayDate(item.created_at)} ·{" "}
                  {new Date(item.created_at).toLocaleTimeString("en-IN", {
                    timeZone: "Asia/Kolkata",
                  })}{" "}
                  IST
                </small>
                {"stage" in item ? (
                  <>
                    <b>
                      {titleOf(item.stage)} · {item.state}
                    </b>
                    <p>
                      {tr("Expected")} {displayDate(item.expected)}{" "}
                      {item.actual &&
                        " · Completed " + displayDate(item.actual)}
                    </p>
                    {item.reason && <div>{item.reason}</div>}
                    {link(docs.find((v) => v.id === item.evidence))}
                  </>
                ) : (
                  <>
                    <b>
                      {mr ? "कागदपत्र प्रकाशित" : tr("Document published")}{" "}
                      {item.restricted ? tr("· Staff only") : ""}
                    </b>
                    {link(item)}
                  </>
                )}
                <div>{item.note}</div>
              </div>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
