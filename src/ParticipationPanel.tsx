import {
  tr,
  hindi,
  hiStages,
  Language,
  useLanguage,
  workspaceUrl,
} from "./language";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  checks,
  example,
  fields,
  type Participation,
  type Meeting,
  type Entry,
} from "./participation";
import { displayDate, today, type Version } from "./records";
import "./participation.css";
type Props = {
  simulate?: boolean;
  mr?: boolean;
  tab: number;
  db?: SupabaseClient;
  sid?: string;
  staff: boolean;
  docs: Version[];
  link: (v?: Version) => ReactNode;
};
type Submit = (
  action: string,
  id?: string,
) => (e: FormEvent<HTMLFormElement>) => Promise<void>;
const format = new Intl.NumberFormat("en-IN");
export default function ParticipationPanel({
  simulate = false,
  mr = false,
  tab,
  db,
  sid,
  staff,
  docs,
  link,
}: Props) {
  const [data, set] = useState<Participation | null>(db ? null : example);
  const [busy, wait] = useState(false);
  const [msg, say] = useState("");
  const [refresh, bump] = useState(0);
  const [selected, select] = useState("");
  useEffect(() => {
    if (!db) return;
    let live = true;
    db.rpc("participation", { sid }).then(({ error, data }) => {
      if (!live) return;
      if (error) {
        set(null);
        say("Could not load records. Refresh to retry.");
      } else set(data);
      wait(false);
    });
    return () => {
      live = false;
    };
  }, [db, sid, refresh]);
  const submit: Submit = (action, id) => async (e) => {
    e.preventDefault();
    if (!db || busy) return;
    wait(true);
    say("");
    const input = { ...Object.fromEntries(new FormData(e.currentTarget)), id };
    try {
      const { error } = await db.rpc("record_participation", {
        sid,
        action,
        input,
      });
      if (error)
        throw Error(
          error.code === "23505"
            ? tr("This date or consent document is already recorded.")
            : error.code === "23514"
              ? tr("Check the values, attendance, decision and evidence.")
              : error.message,
        );
      if (action === "meeting") select("");
      say("Saved.");
      bump((x) => x + 1);
    } catch (err) {
      say(err instanceof Error ? err.message : tr("Unable to save"));
      wait(false);
    }
  };
  const notice = <div role="status">{busy ? tr("Saving…") : msg}</div>;
  if (!data) return msg ? notice : <p>{tr("Loading records…")}</p>;
  const { offers, questions, meetings, reviewers, entries } = data;
  const meeting = meetings.find((m) => m.id === selected) ?? meetings[0];
  const sources = docs.filter((d) => !d.restricted);
  return (
    <section className="participation">
      {notice}
      <fieldset disabled={busy} key={refresh}>
        {tab === 3 && (
          <>
            <h2>{mr ? "विकासकांचे प्रस्ताव" : tr("Developer proposals")}</h2>
            <p>
              {mr
                ? "नोंदवलेल्या अटी मूळ कागदपत्राशी तपासा. रंगीत ओळींमध्ये फरक आहे किंवा माहिती अपूर्ण आहे. कोणतेही गुणांकन केलेले नाही."
                : hindi()
                  ? "हर प्रस्ताव की शर्तें मूल दस्तावेज़ से मिलाएँ। रंगीन पंक्तियों में अंतर या अधूरी जानकारी है। कोई रैंकिंग नहीं दी गई है।"
                  : tr(
                      "Compare recorded terms against the cited version. Shaded rows differ or have missing details. No score or ranking is assigned.",
                    )}
            </p>
            {offers.length ? (
              <div
                className="sheet"
                tabIndex={0}
                aria-label={tr("Scrollable developer comparison")}
              >
                <table>
                  <thead>
                    <tr>
                      <th>{mr ? "प्रस्तावातील अटी" : tr("Offer terms")}</th>
                      {offers.map((o) => (
                        <th key={o.id}>
                          {o.developer}
                          <div>{displayDate(o.created_at)}</div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {fields.map(([k, title]) => (
                      <tr
                        key={k}
                        className={
                          offers.some((o) => o[k] === null) ||
                          new Set(offers.map((o) => o[k])).size > 1
                            ? "diff"
                            : ""
                        }
                      >
                        <th scope="row">
                          {mr
                            ? {
                                area: "अतिरिक्त चटई क्षेत्र (चौ. फूट)",
                                rent: "मासिक पर्यायी भाडे (₹)",
                                corpus: "प्रति सभासद निधी (₹)",
                                shifting: "स्थलांतर खर्च (₹)",
                                months: "बांधकाम (महिने)",
                                guarantee: "बँक हमी",
                              }[k]
                            : tr(title)}
                        </th>
                        {offers.map((o) => {
                          const val = o[k];
                          return (
                            <td key={o.id}>
                              {val == null ? (
                                <span className="badge late">
                                  {mr ? "नमूद नाही" : tr("Not specified")}
                                </span>
                              ) : typeof val === "string" ? (
                                val
                              ) : (
                                (["rent", "corpus", "shifting"].includes(k)
                                  ? "₹"
                                  : "") + format.format(val)
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                    <tr>
                      <th scope="row">
                        {mr ? "मूळ आवृत्ती" : tr("Source version")}
                      </th>
                      {offers.map((o) => (
                        <td key={o.id}>
                          {link(docs.find((v) => v.id === o.source)) ??
                            tr("Refresh vault")}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <p>{tr("No proposals published.")}</p>
            )}
            {staff && (
              <details>
                <summary>{tr("Publish a proposal")}</summary>
                {!sources.length ? (
                  <p>
                    {tr("Add a member-visible PDF in Document vault first.")}
                  </p>
                ) : (
                  <form onSubmit={submit("offer")}>
                    <label>
                      {tr("Developer name")}
                      <input required name="developer" maxLength={100} />
                    </label>
                    <label>
                      {tr("Member-visible source")}
                      <select required name="source" defaultValue="">
                        <option value="">{tr("Choose a version")}</option>
                        {sources.map((v) => (
                          <option value={v.id} key={v.id}>
                            {v.title} · v{v.revision}
                          </option>
                        ))}
                      </select>
                    </label>
                    <p>
                      {tr(
                        "Leave unspecified terms blank. Enter zero only when explicitly offered.",
                      )}
                    </p>
                    <div className="pairs">
                      {fields.map(([k, label]) => (
                        <label key={k}>
                          {label}
                          <input
                            name={k}
                            type={k === "guarantee" ? "text" : "number"}
                            step={k === "area" ? ".01" : "1"}
                            min={k === "months" ? 1 : 0}
                            max={
                              k === "months"
                                ? 1200
                                : k === "area"
                                  ? 99999999
                                  : 999999999999
                            }
                            maxLength={300}
                          />
                        </label>
                      ))}
                    </div>
                    <button>{tr("Publish for members")}</button>
                  </form>
                )}
              </details>
            )}
          </>
        )}
        {tab === 4 && (
          <>
            <h2>{mr ? "सभासदांचे प्रश्न" : tr("Member questions")}</h2>
            <p>
              {questions.filter((q) => !q.answer).length}{" "}
              {tr("unanswered in this view")}
            </p>
            {db && (
              <form onSubmit={submit("ask")}>
                <label>
                  {tr("Ask the committee")}
                  <textarea
                    required
                    maxLength={1000}
                    name="question"
                    placeholder={tr(
                      "Which proposal or decision needs clarification?",
                    )}
                  />
                </label>
                <p>
                  {tr(
                    "Initially private. The committee can share the question and answer without your account ID. Omit personal details.",
                  )}
                </p>
                <button>{mr ? "प्रश्न पाठवा" : tr("Submit question")}</button>
              </form>
            )}
            {questions.map((q) => (
              <article key={q.id}>
                <small>
                  {displayDate(q.created_at)} ·{" "}
                  {q.published
                    ? tr("Shared with members")
                    : q.answer
                      ? tr("Private response")
                      : q.assigned
                        ? tr("Assigned")
                        : tr("Awaiting response")}
                </small>
                <h3>{q.question}</h3>
                {q.answer && <p>{q.answer}</p>}
                {staff && (
                  <details>
                    <summary>{tr("Assign or respond")}</summary>
                    <form onSubmit={submit("reply", q.id)}>
                      <label>
                        {tr("Reviewer")}
                        <select
                          required
                          name="assigned"
                          defaultValue={q.assigned ?? ""}
                        >
                          <option value="">{tr("Choose a reviewer")}</option>
                          {reviewers.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.role} · {r.id}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {tr("Response")}
                        <textarea
                          name="answer"
                          defaultValue={q.answer ?? ""}
                          maxLength={1500}
                        />
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          name="publish"
                          value="yes"
                          defaultChecked={q.published}
                        />{" "}
                        {tr(
                          "I reviewed both texts and approve sharing them with all society members.",
                        )}
                      </label>
                      <button>{tr("Save assignment or response")}</button>
                    </form>
                  </details>
                )}
              </article>
            ))}
          </>
        )}
        {tab === 5 && (
          <>
            <h2>
              {mr
                ? "पुनर्विकासाचा प्राथमिक निर्णय"
                : tr("Preliminary redevelopment decision")}
            </h2>
            {staff && (
              <details>
                <summary>{tr("Record a preliminary meeting")}</summary>
                <form onSubmit={submit("meeting")}>
                  <label>
                    {tr("Meeting date")}
                    <input name="held" required type="date" max={today()} />
                  </label>
                  <label>
                    {tr("Total society membership on this date")}
                    <input
                      name="total"
                      type="number"
                      required
                      min={1}
                      max={1000000}
                    />
                  </label>
                  <p>
                    {tr(
                      "Use the official membership count. The date and count are fixed after saving.",
                    )}
                  </p>
                  <button>{tr("Create meeting register")}</button>
                </form>
              </details>
            )}
            {meeting ? (
              <>
                <label>
                  {tr("Meeting")}
                  <select
                    value={meeting.id}
                    onChange={(e) => select(e.target.value)}
                  >
                    {meetings.map((m) => (
                      <option key={m.id} value={m.id}>
                        {displayDate(m.held)} · {m.total} members
                      </option>
                    ))}
                  </select>
                </label>
                {simulate ? (
                  <Simulation m={meeting} mr={mr} />
                ) : (
                  <Overview meeting={meeting} mr={mr} />
                )}
                {staff && (
                  <Register
                    key={meeting.id}
                    meeting={meeting}
                    entries={entries.filter((e) => e.meeting === meeting.id)}
                    docs={docs.filter((d) => d.restricted)}
                    link={link}
                    submit={submit}
                  />
                )}
              </>
            ) : (
              <p>{tr("No meetings recorded.")}</p>
            )}
          </>
        )}
      </fieldset>
    </section>
  );
}
function Simulation({ m, mr }: { m: Meeting; mr: boolean }) {
  const [physical, set] = useState(m.physical);
  const total = m.physical + m.video;
  return (
    <>
      <div className="simulate">
        <small>
          {mr
            ? "काल्पनिक उदाहरण · जतन होत नाही"
            : tr("WHAT IF · SIMULATION ONLY")}
        </small>
        <label>
          {mr ? "प्रत्यक्ष उपस्थिती" : tr("Physical attendance")} · {physical} /{" "}
          {total}
          <input
            type="range"
            min="0"
            max={total}
            value={physical}
            onChange={(e) => set(Number(e.target.value))}
          />
        </label>
        <p>
          {mr
            ? "एकूण उपस्थिती कायम ठेवून प्रत्यक्ष उपस्थिती ५० करा."
            : tr(
                "Try 50 in person. The rest attend by eligible video. Total attendance and recorded decisions stay fixed.",
              )}
        </p>
        <button onClick={() => set(m.physical)}>
          {mr ? "मूळ आकडे" : tr("Reset example")}
        </button>
      </div>
      <Overview meeting={{ ...m, physical, video: total - physical }} mr={mr} />
    </>
  );
}
function Overview({ meeting: m, mr }: { meeting: Meeting; mr: boolean }) {
  return (
    <>
      <p>
        {m.recorded} of {m.total} {tr("entries recorded ·")} {m.physical}{" "}
        {tr("in person ·")} {m.video} {tr("eligible by video ·")} {m.unknown}{" "}
        {tr("attendee decisions unknown")}
      </p>
      <div className="metrics">
        {checks(m).map((c) => (
          <article key={c.label}>
            <small>
              {mr
                ? (
                    {
                      "Physical presence": "प्रत्यक्ष उपस्थिती",
                      Quorum: "गणपूर्ती",
                      Approvals: "मान्यता",
                    } as Record<string, string>
                  )[c.label]
                : tr(c.label)}
            </small>
            <h2>
              {c.count} / {c.goal}
            </h2>
            <span
              className={
                "badge " + (c.status === "Count reached" ? "done" : "late")
              }
            >
              {mr
                ? c.status === "Count reached"
                  ? "आवश्यक संख्या गाठली"
                  : c.status === "Incomplete"
                    ? "अपूर्ण"
                    : "कमतरता"
                : tr(c.status)}
            </span>
          </article>
        ))}
      </div>
      <p>
        {tr(
          "Each card shows the recorded count against the minimum. Quorum uses two thirds of total membership. Physical presence and approvals each use 51% of the total.",
        )}
      </p>
      <article>
        <small>{mr ? "लेखी संमतीपत्रे" : tr("Written consent documents")}</small>
        <h2>
          {mr
            ? m.approved + " पैकी " + m.consents + " संमतीपत्रे प्राप्त"
            : hindi()
              ? m.approved + " में से " + m.consents + " सहमति पत्र प्राप्त"
              : m.consents + " of " + m.approved + " on file"}
        </h2>
        <progress
          aria-label={tr("Consent documents received")}
          value={m.consents}
          max={m.approved || 1}
        />
        <p>
          {m.approved - m.consents}{" "}
          {tr(
            "approving members without a linked file. Letters do not add approvals.",
          )}
        </p>
      </article>
      <p>
        {tr(
          "For tracking existing records only. Verify video eligibility and meeting procedure independently. These counts do not certify a resolution.",
        )}{" "}
        <a
          target="_blank"
          rel="noreferrer"
          href="https://gr.maharashtra.gov.in/Site/Upload/Government%20Resolutions/Marathi/202609301657141847.pdf#page=3"
        >
          {tr("Order pp. 3–4")}
        </a>
      </p>
    </>
  );
}
function Register({
  meeting,
  entries,
  docs,
  link,
  submit,
}: {
  meeting: Meeting;
  entries: Entry[];
  docs: Version[];
  link: Props["link"];
  submit: Submit;
}) {
  const [code, set] = useState("");
  const [attendance, attend] = useState("Physical");
  const [decision, decide] = useState("Unrecorded");
  const current = entries.find((e) => e.code === code);
  function edit(e?: Entry) {
    set(e?.code ?? "");
    attend(e?.attendance ?? "Physical");
    decide(e?.decision ?? "Unrecorded");
  }
  return (
    <article>
      <small>{tr("Restricted register · Staff only")}</small>
      <h3>{code ? "Correct " + code : tr("Record attendance")}</h3>
      <p>
        {tr(
          "Use one stable society register code per person. Only record video attendance after verifying eligibility. Link individual written letters from the restricted vault after the decision.",
        )}
      </p>
      <form
        key={code}
        onSubmit={(e) => {
          const value = String(
            new FormData(e.currentTarget).get("code"),
          ).toUpperCase();
          if (!code && entries.some((x) => x.code === value)) {
            e.preventDefault();
            alert("Use Edit on the existing entry.");
            return;
          }
          void submit("entry", meeting.id)(e);
        }}
      >
        <label>
          {tr("Member code")}
          <input
            name="code"
            pattern="[A-Za-z0-9\-]{1,32}"
            required
            readOnly={!!code}
            defaultValue={code}
          />
        </label>
        <label>
          {tr("Attendance")}
          <select
            name="attendance"
            value={attendance}
            onChange={(e) => {
              attend(e.target.value);
              decide("Unrecorded");
            }}
          >
            {["Physical", "Eligible video", "Absent"].map((k) => (
              <option key={k} value={k}>
                {tr(k)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {tr("Decision")}
          <select
            name="decision"
            value={decision}
            onChange={(e) => decide(e.target.value)}
          >
            <option value="Unrecorded">{tr("Unrecorded")}</option>
            {attendance !== "Absent" && (
              <>
                <option value="Approved">{tr("Approved")}</option>
                <option value="Against">{tr("Against")}</option>
                <option value="Abstained">{tr("Abstained")}</option>
              </>
            )}
          </select>
        </label>
        {decision === "Approved" && (
          <label>
            {tr("Written consent")}
            <select name="consent" defaultValue={current?.consent ?? ""}>
              <option value="">{tr("Pending")}</option>
              {docs.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.title} · v{v.revision}
                </option>
              ))}
            </select>
          </label>
        )}
        <button>{tr("Save entry")}</button>
        {code && (
          <button type="button" className="paper" onClick={() => edit()}>
            {tr("Cancel correction")}
          </button>
        )}
      </form>
      {entries.map((e) => (
        <div className="registerLine" key={e.code}>
          <b>{e.code}</b> {e.attendance} · {e.decision}{" "}
          {e.consent
            ? link(docs.find((v) => v.id === e.consent))
            : e.decision === "Approved"
              ? tr("· Consent pending")
              : ""}
          <button className="paper" onClick={() => edit(e)}>
            {tr("Edit")} {e.code}
          </button>
        </div>
      ))}
    </article>
  );
}
