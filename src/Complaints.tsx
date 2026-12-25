import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useLanguage, tr } from "./language";
type Ticket = {
  id: string;
  number: number;
  title: string;
  place: string;
  category: string;
  priority: string;
  status: string;
  mine: boolean;
  assigned: boolean;
  reporter: string | null;
  handler: string | null;
};
type Desk = {
  tickets: Ticket[];
  staff: {
    id: string;
    name: string | null;
    role: string;
    office: string | null;
    flat: string;
    self: boolean;
  }[];
};
type Detail = {
  body: string;
  photo: string | null;
  assignee: string | null;
  events: {
    actor: string | null;
    action: string;
    at: string;
    note: string | null;
    assigned: string | null;
  }[];
};
const categories = [
  "Water",
  "Electricity",
  "Lift",
  "Cleaning",
  "Security",
  "Plumbing",
  "Parking",
  "Other",
];
const actions: Record<string, string> = {
  create: "Reported",
  assign: "Assigned",
  start: "In progress",
  resolve: "Resolved",
  comment: "Update",
  reopen: "Reopened",
};
async function photo(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 8388608
  )
    throw Error();
  const img = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1600 / Math.max(img.width, img.height)),
      canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error();
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const result = canvas.toDataURL("image/jpeg", 0.8).split(",")[1];
    if (!result || result.length > 2796200) throw Error();
    return result;
  } finally {
    img.close();
  }
}
export function Complaints({
  db,
  sid,
  role,
}: {
  db: SupabaseClient;
  sid: string;
  role: string;
}) {
  const lang = useLanguage(),
    t = tr;
  const [desk, set] = useState<Desk>({ tickets: [], staff: [] }),
    [view, open] = useState(""),
    [detail, show] = useState<Detail>(),
    [busy, wait] = useState(true),
    [error, warn] = useState(""),
    [filter, select] = useState(""),
    [q, search] = useState("");
  async function call(op: string, details: Record<string, unknown> = {}) {
    const { data, error } = await db.rpc("complaint_desk", {
      sid,
      op,
      details,
    });
    if (error) throw error;
    return data;
  }
  async function run(op: string, details: Record<string, unknown> = {}) {
    wait(true);
    warn("");
    let saved = false;
    try {
      const file = details.photo;
      if (file instanceof File) {
        delete details.photo;
        if (file.size)
          try {
            details.photo = await photo(file);
          } catch {
            warn("Choose a smaller JPG, PNG or WebP (8 MB max)");
            return;
          }
      }
      let id = "";
      if (op === "initial") {
        const p = new URLSearchParams(location.search);
        if (p.get("sid") === sid && p.get("notice"))
          id = await call("locate", { id: p.get("notice") });
      } else if (op === "read") id = String(details.id);
      else if (op !== "list") {
        id = await call(op, details);
        saved = true;
        open("");
        show(undefined);
        select("");
        search("");
      }
      const next: Desk = await call("list");
      set(next);
      if (id && next.tickets.some((x) => x.id === id)) {
        show(await call("read", { id }));
        open(id);
      }
    } catch {
      warn(
        saved
          ? "Saved. Refresh to see changes."
          : "Unable to complete request. Check access and try again.",
      );
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void run("initial");
  }, [sid]);
  const item = desk.tickets.find((x) => x.id === view),
    staff = role === "admin" || (role === "committee" && item?.assigned),
    closed = item?.status === "Resolved";
  const results = desk.tickets.filter(
    (x) =>
      (!filter ||
        x.status === filter ||
        (filter === "Assigned to me" && x.assigned)) &&
      [x.title, x.place, x.number, x.reporter, x.handler]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const options = (list: string[]) =>
    list.map((x) => (
      <option key={x} value={x}>
        {t(x)}
      </option>
    ));
  return (
    <article className="space-y-4 break-words" aria-busy={busy}>
      <div className="flex flex-wrap gap-3 items-center justify-between">
        {view ? (
          <button
            disabled={busy}
            onClick={() => {
              open("");
              show(undefined);
              warn("");
            }}
          >
            ← {t("All requests")}
          </button>
        ) : (
          <button
            disabled={busy}
            onClick={() => {
              open("new");
              warn("");
            }}
          >
            ＋ {t("New request")}
          </button>
        )}
        {view !== "new" && (
          <button
            disabled={busy}
            onClick={() => run(view ? "read" : "list", { id: view })}
          >
            {t("Refresh")}
          </button>
        )}
      </div>
      {error && <p role="alert">{t(error)}</p>}
      {busy && <p role="status">{t("Loading…")}</p>}
      {view === "new" ? (
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const data = Object.fromEntries(new FormData(e.currentTarget));
            if (["title", "place", "body"].some((k) => !String(data[k]).trim()))
              return warn("Fill in all required fields");
            void run("create", data);
          }}
        >
          <h2>{t("New request")}</h2>
          <p>{t("Visible to you, society admins and assigned staff.")}</p>
          <label>
            {t("Title")}
            <input required name="title" maxLength={100} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              {t("Category")}
              <select name="category">{options(categories)}</select>
            </label>
            <label>
              {t("Priority")}
              <select name="priority">{options(["Normal", "Urgent"])}</select>
            </label>
          </div>
          <label>
            {t("Location")}
            <input required name="place" maxLength={120} />
          </label>
          <label>
            {t("Description")}
            <textarea name="body" required rows={4} maxLength={2000} />
          </label>
          <label>
            {t("Photo (optional)")}
            <input
              type="file"
              name="photo"
              accept="image/jpeg,image/png,image/webp"
            />
          </label>
          <button disabled={busy}>{t("Submit request")}</button>
        </form>
      ) : item && detail ? (
        <div className="grid gap-4">
          <h2>
            #{item.number} · {item.title}
          </h2>
          <strong>
            {[item.category, item.priority, item.status]
              .map((x) => t(x))
              .join(" · ")}
          </strong>
          <p>
            {item.reporter || t("Member")} · {item.place}
          </p>
          <p className="whitespace-pre-wrap">{detail.body}</p>
          {detail.photo && (
            <img
              className="max-h-96 max-w-full object-contain"
              src={"data:image/jpeg;base64," + detail.photo}
              alt={t("Attached photo")}
            />
          )}
          <p>
            {t("Assigned to")} · {item.handler || t("Unassigned")}
          </p>
          {role === "admin" && !closed && (
            <form
              key={detail.assignee}
              className="flex flex-wrap gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void run("assign", {
                  id: view,
                  assignee: new FormData(e.currentTarget).get("person"),
                });
              }}
            >
              <select
                name="person"
                aria-label={t("Assigned to")}
                required
                defaultValue={detail.assignee || ""}
              >
                <option value="">{t("Choose staff")}</option>
                {desk.staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {[
                      s.name,
                      s.office || t(s.role),
                      s.flat,
                      s.self ? t("You") : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </option>
                ))}
              </select>
              <button disabled={busy}>{t("Assign")}</button>
            </form>
          )}
          {staff && item.status === "Open" && (
            <button disabled={busy} onClick={() => run("start", { id: view })}>
              {t("Start work")}
            </button>
          )}
          <h3>{t("Request history")}</h3>
          <ol className="space-y-3">
            {detail.events.map((e, i) => (
              <li className="border-l-2 border-teal-600 pl-3" key={i}>
                <strong>
                  {[t(actions[e.action]), e.assigned, e.actor]
                    .filter(Boolean)
                    .join(" · ")}
                </strong>
                <div>
                  <small>{new Date(e.at).toLocaleString(lang + "-IN")}</small>
                </div>
                <p className="whitespace-pre-wrap">{e.note}</p>
              </li>
            ))}
          </ol>
          {(!closed || item.mine) && (
            <form
              className="grid gap-3"
              key={detail.events.length}
              onSubmit={(e) => {
                e.preventDefault();
                const note = String(
                  new FormData(e.currentTarget).get("note"),
                ).trim();
                if (!note) return warn("Add a note");
                const op =
                  (
                    (e.nativeEvent as SubmitEvent)
                      .submitter as HTMLButtonElement | null
                  )?.value || "comment";
                void run(op, { id: view, note });
              }}
            >
              <label>
                {t("Add a note")}
                <textarea name="note" required maxLength={1500} />
              </label>
              <div className="flex gap-3 flex-wrap">
                {closed ? (
                  <button disabled={busy} value="reopen">
                    {t("Reopen")}
                  </button>
                ) : (
                  <>
                    <button disabled={busy} value="comment">
                      {t("Add update")}
                    </button>
                    {staff && (
                      <button disabled={busy} value="resolve">
                        {t("Resolve")}
                      </button>
                    )}
                  </>
                )}
              </div>
            </form>
          )}
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="search"
              aria-label={t("Search requests")}
              placeholder={t("Search requests")}
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            <select
              aria-label={t("Status")}
              value={filter}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">
                {t("All requests")} ({desk.tickets.length})
              </option>
              {options([
                "Open",
                "In progress",
                "Resolved",
                ...(role === "member" ? [] : ["Assigned to me"]),
              ])}
            </select>
          </div>
          {!busy && !error && !results.length && (
            <p>{t("No matching requests")}</p>
          )}
          {results.map((x) => (
            <button
              key={x.id}
              disabled={busy}
              style={{
                display: "grid",
                width: "100%",
                textAlign: "left",
                background: "#f0f7fa",
                color: "#102e49",
                padding: "1rem",
                justifyContent: "stretch",
                whiteSpace: "normal",
              }}
              onClick={() => run("read", { id: x.id })}
            >
              <span className="flex justify-between gap-3 flex-wrap">
                <strong>
                  #{x.number} · {x.title}
                </strong>
                <b className="text-teal-800">{t(x.status)}</b>
              </span>
              <span>
                {[
                  t(x.priority),
                  t(x.category),
                  x.place,
                  x.handler || t("Unassigned"),
                ].join(" · ")}
              </span>
            </button>
          ))}
        </>
      )}
    </article>
  );
}
