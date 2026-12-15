import { useEffect, useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import ParticipationPanel from "./ParticipationPanel";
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
];
const icons = [
  ListChecks,
  FileText,
  History,
  Columns3,
  MessagesSquare,
  ClipboardCheck,
];
type Props = { db?: SupabaseClient; sid?: string; role?: string };
export default function Project({ db, sid, role }: Props) {
  const staff = !!db && (role === "committee" || role === "admin");
  const [tab, change] = useState(0);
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
            ? "A newer revision exists. Refresh before uploading again."
            : result.error.message,
        );
      choose("");
      say("Published successfully.");
      refresh((n) => n + 1);
    } catch (err) {
      say(err instanceof Error ? err.message : "Unable to save. Please retry.");
      working(false);
    }
  }
  const categories = ["Minutes", "Tender", "Report", "Agreement", "Other"];
  return (
    <section className="project">
      <div className="bar">
        <div>
          <small>REDEVELOPMENT · DEVELOPER ROUTE</small>
          <h2>{complete} of 8 stages complete</h2>
          <progress max={8} value={complete} aria-label="Stages completed" />
        </div>
        <span>
          {delays} delayed or overdue · {heads.length} documents
        </span>
        {db && (
          <button
            disabled={busy}
            aria-label="Refresh records"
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
          const Icon = icons[i];
          return (
            <button
              key={label}
              aria-pressed={tab === i}
              onClick={() => {
                change(i);
                choose("");
                say("");
              }}
            >
              <Icon size={18} />
              {label}
            </button>
          );
        })}
      </nav>
      <div role="status">{busy ? "Working…" : msg}</div>
      {tab >= 3 && (
        <ParticipationPanel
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
                : "Add a document"}
          </h2>
          <form key={edit} onSubmit={save}>
            {tab === 0 ? (
              <>
                <label>
                  Status
                  <select
                    value={state}
                    onChange={(e) => progress(e.target.value)}
                  >
                    {["Planned", "In progress", "Delayed", "Completed"].map(
                      (s) => (
                        <option key={s}>{s}</option>
                      ),
                    )}
                  </select>
                </label>
                <label>
                  Expected date
                  <input
                    type="date"
                    name="due"
                    required
                    defaultValue={prior?.expected}
                  />
                </label>
                {state === "Completed" && (
                  <label>
                    Actual completion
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
                  Reason for delay (required for delayed or late completion)
                  <input
                    name="explanation"
                    required={state === "Delayed"}
                    defaultValue={prior?.reason ?? ""}
                    maxLength={500}
                  />
                </label>
                <label>
                  Supporting version
                  <select
                    name="attachment"
                    defaultValue={prior?.evidence ?? ""}
                  >
                    <option value="">No attachment</option>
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
                      Title
                      <input name="label" maxLength={120} required />
                    </label>
                    <label>
                      Category
                      <select name="kind">
                        {categories.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Access
                      <select name="audience">
                        <option value="staff">Admin and committee only</option>
                        <option value="members">All society members</option>
                      </select>
                    </label>
                  </>
                )}
                <label>
                  PDF up to 5 MB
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
              Update summary
              <input name="summary" required maxLength={500} />
            </label>
            <p>
              {tab === 0 || (active && !active.restricted)
                ? "All society members can read this update."
                : active
                  ? "Committee and admin only."
                  : "Check access before publishing."}{" "}
              History is retained.
            </p>
            <div className="flex gap-3">
              <button disabled={busy}>Publish</button>
              <button type="button" className="link" onClick={() => choose("")}>
                Cancel
              </button>
            </div>
          </form>
        </article>
      )}
      {tab === 0 && (
        <>
          <p>
            Dates are entered by the society. Page links open the Maharashtra
            order of 30 September 2026. This tracker does not certify
            compliance.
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
                  <b>{title}</b>{" "}
                  <a
                    href={order + "#page=" + page}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Order p. {page}
                  </a>
                  {u && (
                    <>
                      <p>
                        Expected {displayDate(u.expected)}{" "}
                        {u.actual && " · Completed " + displayDate(u.actual)}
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
                    {s}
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
                      Update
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
              placeholder="Search document titles"
              aria-label="Search document titles"
              value={search}
              onChange={(e) => filter(e.target.value)}
            />
            <select
              aria-label="Filter category"
              value={category}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            {staff && (
              <button onClick={() => choose("new")}>Add document</button>
            )}
          </div>
          {!visible.length && !busy && <p>No matching documents.</p>}
          {visible.map((v) => (
            <article key={v.id}>
              <small>
                {v.category} ·{" "}
                {v.restricted ? "Committee and admin" : "All members"}
              </small>
              <h2>{v.title}</h2>
              {link(v)}
              <p>
                {displayDate(v.created_at)} · {v.note}
              </p>
              <details>
                <summary>Version history ({v.revision})</summary>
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
                  Upload new version
                </button>
              )}
            </article>
          ))}
        </>
      )}
      {tab === 2 && (
        <>
          {!log.length && !busy && <p>No updates yet.</p>}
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
                      Expected {displayDate(item.expected)}{" "}
                      {item.actual &&
                        " · Completed " + displayDate(item.actual)}
                    </p>
                    {item.reason && <div>{item.reason}</div>}
                    {link(docs.find((v) => v.id === item.evidence))}
                  </>
                ) : (
                  <>
                    <b>
                      Document published {item.restricted ? "· Staff only" : ""}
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
