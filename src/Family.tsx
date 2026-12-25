import { useState, useEffect } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Users, Phone, RefreshCw } from "lucide-react";
import { tr } from "./language";

type Card = {
  name?: string;
  flat?: string;
  phone?: string;
  emergency_name?: string;
  emergency_phone?: string;
};
type Relative = {
  id: string;
  name: string;
  relation: string;
  flat: string;
  host: string;
  email: string;
  state: string;
};
type Desk = {
  eligible: boolean;
  delivery?: string;
  contact?: Card;
  contacts: Card[];
  family: Relative[];
};
const relations = [
  "Partner",
  "Parent",
  "Adult child",
  "Sibling",
  "Other relative",
];
export function Family({
  db,
  sid,
  review = false,
  flat,
}: {
  db: SupabaseClient;
  sid: string;
  review?: boolean;
  flat?: string;
}) {
  const [data, set] = useState<Desk>(),
    [busy, wait] = useState(false),
    [message, say] = useState("");
  const [filter, search] = useState("");
  async function load() {
    const r = await db.rpc("family_desk", {
      sid,
      op: review ? "review" : "list",
    });
    if (r.error) {
      set(undefined);
      say(r.error.message);
      return;
    }
    set(r.data);
  }
  useEffect(() => {
    void load();
  }, [sid, review, db]);
  async function act(
    op: string,
    details: Record<string, unknown>,
    form?: HTMLFormElement,
  ) {
    wait(true);
    say("");
    try {
      const { data: next, error } = await db.rpc("family_desk", {
        sid,
        op,
        details,
      });
      if (error) {
        say(error.message);
        return;
      }
      if (op === "request") form?.reset();
      if (next.delivery) {
        say("Sending invitation…");
        const result = await db.functions.invoke("send-invitation", {
          body: { sid, id: next.delivery },
        });
        say(
          !result.error && result.data?.sent
            ? "Invitation email sent."
            : "Invitation saved. Retry email after one minute.",
        );
      } else
        say(
          op === "contact"
            ? "Contact details saved."
            : op === "request"
              ? "Sent for admin approval."
              : "Request updated.",
        );
    } catch {
      say("Check the request status before retrying.");
    } finally {
      try {
        await load();
      } finally {
        wait(false);
      }
    }
  }
  const card = data?.contact;
  const matches = (...fields: (string | undefined)[]) =>
    fields.join(" ").toLowerCase().includes(filter.trim().toLowerCase());
  const items =
    data?.family.filter((x) => matches(x.host, x.flat, x.email, x.name)) ?? [];
  return (
    <article className="familyDesk">
      <div className="flex justify-between items-center gap-3">
        <h2 className="flex items-center gap-2">
          <Users />
          {tr(review ? "Family requests" : "My family")}
        </h2>
        <button
          type="button"
          disabled={busy}
          aria-label={tr("Refresh")}
          onClick={() => void load()}
        >
          <RefreshCw size={16} />
        </button>
      </div>
      <p role="status">{tr(message)}</p>
      {data && (
        <>
          {review ? (
            <>
              <p>
                {tr(
                  "Approval sends an invitation for member access to the same flat.",
                )}
              </p>
              <input
                type="search"
                aria-label={tr("Search family requests")}
                placeholder={tr("Search by name or flat")}
                value={filter}
                onChange={(e) => search(e.target.value)}
              />
            </>
          ) : (
            <>
              {data.eligible ? (
                <details>
                  <summary>
                    {tr("Add family member")} · {flat}
                  </summary>
                  <p>
                    {tr(
                      "For adult relatives living with you. Each person needs a separate email. Your society admin reviews the request.",
                    )}
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void act(
                        "request",
                        Object.fromEntries(new FormData(e.currentTarget)),
                        e.currentTarget,
                      );
                    }}
                  >
                    <label>
                      {tr("Full name")}
                      <input
                        name="name"
                        required
                        maxLength={60}
                        pattern={".*\\S.*"}
                      />
                    </label>
                    <label>
                      {tr("Email address")}
                      <input
                        type="email"
                        name="email"
                        required
                        maxLength={254}
                      />
                    </label>
                    <label>
                      {tr("Relationship")}
                      <select name="relation" required defaultValue="">
                        <option disabled value="">
                          {tr("Choose relationship")}
                        </option>
                        {relations.map((x) => (
                          <option value={x} key={x}>
                            {tr(x)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button disabled={busy}>{tr("Submit for approval")}</button>
                  </form>
                </details>
              ) : (
                <p>
                  {tr(
                    "Only resident owners and tenants with an assigned flat can request family accounts.",
                  )}
                </p>
              )}
              <small>
                {tr("Family logins do not change your resident count.")}
              </small>
            </>
          )}
          {!items.length && <p>{tr("No family requests.")}</p>}
          {items.map((x) => (
            <div
              className="rounded-xl border border-slate-200 p-4 my-3"
              key={x.id}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <strong>
                  {x.name} · {tr(x.relation)}
                </strong>
                <span className="rounded-lg bg-teal-50 px-3 py-1 text-teal-900">
                  {tr(x.state)}
                </span>
              </div>
              <p>
                {x.flat} · {tr("Requested by")} {x.host || tr("Name pending")}
              </p>
              <p className="break-all">{x.email}</p>
              <div className="flex gap-2 flex-wrap">
                {review && x.state === "Pending" && (
                  <>
                    <button
                      disabled={busy}
                      onClick={() => void act("approve", { id: x.id })}
                    >
                      {tr("Approve and email")}
                    </button>
                    <button
                      disabled={busy}
                      className="link"
                      onClick={() => void act("decline", { id: x.id })}
                    >
                      {tr("Decline")}
                    </button>
                  </>
                )}
                {review && x.state === "Invited" && (
                  <button
                    disabled={busy}
                    onClick={() => void act("resend", { id: x.id })}
                  >
                    {tr("Retry email")}
                  </button>
                )}
                {((!review && x.state === "Pending") ||
                  x.state === "Invited") && (
                  <button
                    className="link"
                    disabled={busy}
                    onClick={() => void act("cancel", { id: x.id })}
                  >
                    {tr("Cancel")}
                  </button>
                )}
              </div>
            </div>
          ))}
          {review ? (
            <details>
              <summary>{tr("Resident contacts")}</summary>
              {data.contacts
                .filter((c) => matches(c.name, c.flat))
                .map((c, i) => (
                  <div key={i} className="my-3 border-b border-slate-200 pb-3">
                    <strong>
                      {c.name || tr("Name pending")} · {c.flat}
                    </strong>
                    <p>
                      <a href={"tel:" + c.phone}>{c.phone}</a>
                    </p>
                    {c.emergency_phone && (
                      <p>
                        {tr("Emergency contact")} · {c.emergency_name} ·{" "}
                        <a href={"tel:" + c.emergency_phone}>
                          {c.emergency_phone}
                        </a>
                      </p>
                    )}
                  </div>
                ))}
            </details>
          ) : (
            <details>
              <summary>{tr("Phone and emergency contact")}</summary>
              <p>
                {tr(
                  "Optional. Only you and your society admins can see these details. Ask permission before sharing another person’s number. Clear all fields and save to remove.",
                )}
              </p>
              <form
                key={JSON.stringify(card)}
                onSubmit={(e) => {
                  e.preventDefault();
                  let input = Object.fromEntries(new FormData(e.currentTarget));
                  if (
                    Boolean(String(input.emergency_name).trim()) !==
                    Boolean(input.emergency_phone)
                  ) {
                    say("Enter both emergency contact fields.");
                    return;
                  }
                  void act("contact", input);
                }}
              >
                <label>
                  {tr("My phone")}
                  <input
                    name="phone"
                    type="tel"
                    pattern="[+]?[0-9]{7,15}"
                    defaultValue={card?.phone ?? ""}
                  />
                </label>
                <label>
                  {tr("Emergency contact")}
                  <input
                    name="emergency_name"
                    maxLength={60}
                    defaultValue={card?.emergency_name ?? ""}
                  />
                </label>
                <label>
                  {tr("Emergency phone")}
                  <input
                    name="emergency_phone"
                    type="tel"
                    pattern="[+]?[0-9]{7,15}"
                    defaultValue={card?.emergency_phone ?? ""}
                  />
                </label>
                <small>{tr("Use 7 to 15 digits without spaces.")}</small>
                <button disabled={busy}>
                  <Phone size={16} />
                  {tr("Save contacts")}
                </button>
              </form>
            </details>
          )}
        </>
      )}
    </article>
  );
}
