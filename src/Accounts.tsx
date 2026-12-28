import { useState, useEffect, useRef } from "react";
import { createPortal, flushSync } from "react-dom";
import type { SupabaseClient } from "@supabase/supabase-js";
import { tr as t, useLanguage } from "./language";
import "./accounts.css";

type Payment = {
  id: string;
  posted: string;
  memo: string;
  amount: number;
  reference: string | null;
};
type Receipt = Payment & { flat: string };
type Entry = Payment & {
  direction: string;
  category: string;
  automated: boolean;
  reason: string | null;
};
type Line = {
  direction: string;
  category: string;
  budget: number | null;
  amount: number;
};
type Report = {
  start: string;
  end: string;
  income: number;
  expense: number;
  budget: number;
  summary: Line[];
  ledger: Entry[];
  receipts: Receipt[];
};
const costs = [
  "Repairs",
  "Utilities",
  "Security",
  "Cleaning",
  "Staff",
  "Administration",
  "Other expenses",
];
const income = ["Interest", "Rent", "Donations", "Other income"];
export function statementCsv(data: Report) {
  const rows = [
    ["From", "Through", "Type", "Category", "Actual INR", "Budget INR"],
    ...data.summary.map((x) => [
      data.start,
      data.end,
      x.direction,
      x.category,
      x.amount.toFixed(2),
      x.budget?.toFixed(2) ?? "",
    ]),
    [data.start, data.end, "Total", "Income", data.income.toFixed(2), ""],
    [
      data.start,
      data.end,
      "Total",
      "Expense",
      data.expense.toFixed(2),
      data.budget.toFixed(2),
    ],
    [
      data.start,
      data.end,
      "Total",
      "Net cash flow",
      (data.income - data.expense).toFixed(2),
      "",
    ],
  ];
  return rows.map((row) => row.join(",")).join("\r\n");
}
function download(data: Report) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([statementCsv(data)], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "SocietyShield-" + data.start + "-" + data.end + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function Accounts({
  db,
  sid,
  name,
  admin,
}: {
  db: SupabaseClient;
  sid: string;
  name: string;
  admin: boolean;
}) {
  const lang = useLanguage(),
    money = (n: number) =>
      n.toLocaleString(lang + "-IN", { style: "currency", currency: "INR" });
  const today = new Date().toLocaleDateString("sv-SE", {
    timeZone: "Asia/Kolkata",
  });
  const [month, setMonth] = useState(today.slice(0, 7)),
    [period, setPeriod] = useState("monthly"),
    [tab, choose] = useState("Report"),
    [mode, edit] = useState(""),
    [data, set] = useState<Report>(),
    [msg, tell] = useState(""),
    [busy, wait] = useState(true),
    [printable, print] = useState<Receipt | "summary">();
  const seq = useRef(0);
  async function run(op = "report", fields: Record<string, unknown> = {}) {
    const request = ++seq.current;
    wait(true);
    tell("");
    let saved = false;
    try {
      if (op !== "report") {
        const result = await db.rpc("society_accounts", {
          sid,
          op,
          details: { month, ...fields },
        });
        if (result.error) {
          tell(
            result.error.code === "23505"
              ? "Reference already used"
              : "Check the details and refresh before retrying.",
          );
          return;
        }
        saved = true;
        edit("");
        choose(op === "void" ? "Ledger" : "Report");
      }
      const result = await db.rpc("society_accounts", {
        sid,
        op: "report",
        details: { month, period },
      });
      if (request !== seq.current) return;
      if (result.error) throw result.error;
      set(result.data);
      if (saved) tell("Saved");
    } catch {
      if (request === seq.current) {
        set(undefined);
        tell(
          saved
            ? "Saved. Refresh to see changes."
            : "Unable to complete request. Check access and try again.",
        );
      }
    } finally {
      if (request === seq.current) wait(false);
    }
  }
  useEffect(() => {
    set(undefined);
    edit("");
    if (/^20\d\d-\d\d$/.test(month)) void run();
    else {
      wait(false);
      tell("Choose month");
    }
  }, [month, period, sid]);
  function paper(item: Receipt | "summary") {
    flushSync(() => print(item));
    try {
      window.print();
    } finally {
      print(undefined);
    }
  }
  const report = data && (
    <>
      <p>
        {data.start} — {data.end} · INR
      </p>
      <div className="grid gap-2 sm:grid-cols-3">
        {(
          [
            ["Income", data.income],
            ["Expense", data.expense],
            ["Net cash flow", data.income - data.expense],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="rounded-xl bg-slate-100 p-3 break-words">
            <small>{t(label)}</small>
            <strong className="block text-lg">{money(value)}</strong>
          </div>
        ))}
      </div>
      <h3>
        {t("Spending budget")} · {money(data.budget)}
      </h3>
      <p>
        {t("Budget less expenses")} · {money(data.budget - data.expense)}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr>
              {["Category", "Actual", "Budget", "Remaining"].map((x) => (
                <th key={x}>{t(x)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.summary.map((x) => (
              <tr key={x.category}>
                <td>
                  {t(x.category)}
                  <small className="block">{t(x.direction)}</small>
                </td>
                <td>{money(x.amount)}</td>
                <td>{x.budget === null ? "—" : money(x.budget)}</td>
                <td
                  className={
                    x.budget !== null && x.budget < x.amount
                      ? "text-red-800"
                      : ""
                  }
                >
                  {x.budget === null ? "—" : money(x.budget - x.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!data.summary.length && <p>{t("No matching records")}</p>}
    </>
  );
  function receipt(x: Receipt) {
    return (
      <div className="space-y-2 break-words">
        <h3>
          {t("Maintenance receipt")} · {x.flat}
        </h3>
        <strong>{money(x.amount)}</strong>
        <p>{x.memo}</p>
        <p>
          {t("Paid")} · {x.posted}
        </p>
        <p>
          {t("Receipt reference")} · {x.reference}
        </p>
      </div>
    );
  }
  return (
    <article className="accounts space-y-4">
      <div className="flex items-end flex-wrap gap-3">
        <label>
          {t("Choose month")}
          <input
            type="month"
            min="2000-01"
            max="2099-12"
            disabled={busy}
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
        </label>
        <label>
          {t("Period")}
          <select
            value={period}
            disabled={busy}
            onChange={(e) => setPeriod(e.target.value)}
          >
            <option value="monthly">{t("Monthly")}</option>
            <option value="annual">{t("Financial year (Apr–Mar)")}</option>
          </select>
        </label>
        <button disabled={busy || !month} onClick={() => run()}>
          {t("Refresh")}
        </button>
      </div>
      <p role="status">{busy ? t("Loading…") : t(msg)}</p>
      {data && (
        <fieldset className="min-w-0 space-y-4 border-0 p-0" disabled={busy}>
          <div className="flex gap-2 flex-wrap">
            {["Report", "Receipts", ...(admin ? ["Ledger"] : [])].map((x) => (
              <button
                key={x}
                aria-pressed={tab === x}
                onClick={() => {
                  choose(x);
                  edit("");
                  tell("");
                }}
              >
                {t(x)}
              </button>
            ))}
          </div>
          {admin && period === "monthly" && (
            <div className="flex flex-wrap gap-2">
              {["Income", "Expense", "Budget"].map((x) => (
                <button
                  key={x}
                  aria-pressed={mode === x}
                  onClick={() => {
                    edit(mode === x ? "" : x);
                    tell("");
                  }}
                >
                  + {t(x)}
                </button>
              ))}
            </div>
          )}
          {admin && mode && (
            <form
              className="grid gap-3 rounded-xl bg-slate-50 p-4"
              key={mode}
              onSubmit={(e) => {
                e.preventDefault();
                void run(
                  mode,
                  Object.fromEntries(new FormData(e.currentTarget)),
                );
              }}
            >
              <h3>
                {t(mode)} · {month}
              </h3>
              <p>
                {t(
                  mode === "Budget"
                    ? "Saving replaces this category’s monthly budget."
                    : "Paid maintenance is included automatically. Enter other transactions only.",
                )}
              </p>
              <label>
                {t("Category")}
                <select name="category">
                  {(mode === "Income" ? income : costs).map((x) => (
                    <option key={x} value={x}>
                      {t(x)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("Amount")} (₹)
                <input
                  required
                  name="amount"
                  type="number"
                  min={mode === "Budget" ? 0 : 0.01}
                  max="9999999999.99"
                  step="0.01"
                />
              </label>
              {mode !== "Budget" && (
                <>
                  <label>
                    {t("Transaction date")}
                    <input
                      type="date"
                      name="posted"
                      required
                      min={data.start}
                      max={data.end < today ? data.end : today}
                      defaultValue={
                        today.startsWith(month) ? today : data.start
                      }
                    />
                  </label>
                  <label>
                    {t("Reference")}
                    <input name="reference" maxLength={80} required />
                  </label>
                  <label>
                    {t("Description")}
                    <input name="memo" maxLength={300} required />
                  </label>
                </>
              )}
              <div className="flex gap-2">
                <button>{t("Save")}</button>
                <button type="button" onClick={() => edit("")}>
                  {t("Cancel")}
                </button>
              </div>
            </form>
          )}
          {tab === "Report" ? (
            <>
              {report}
              <div className="flex flex-wrap gap-2">
                <button onClick={() => download(data)}>
                  {t("Download CSV")}
                </button>
                <button onClick={() => paper("summary")}>
                  {t("Print report")}
                </button>
              </div>
            </>
          ) : tab === "Receipts" ? (
            <>
              {!data.receipts.length && (
                <p>{t("No receipts available for this period.")}</p>
              )}
              {data.receipts.map((x) => (
                <div
                  className="border-t border-slate-200 pt-3 space-y-2"
                  key={x.id}
                >
                  {receipt(x)}
                  <button onClick={() => paper(x)}>{t("Print receipt")}</button>
                </div>
              ))}
            </>
          ) : (
            admin && (
              <>
                {!data.ledger.length && <p>{t("No matching records")}</p>}
                {data.ledger.map((x) => (
                  <div
                    key={x.id}
                    className="space-y-2 border-t border-slate-200 py-3 break-words"
                  >
                    <strong>
                      {x.posted} · {t(x.direction)} · {money(x.amount)}
                    </strong>
                    <p>
                      {t(x.category)} · {x.memo} · {x.reference}
                    </p>
                    {x.reason ? (
                      <p>
                        {t("Voided")} · {x.reason}
                      </p>
                    ) : (
                      !x.automated && (
                        <details>
                          <summary>{t("Void entry")}</summary>
                          <form
                            className="grid gap-2"
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (window.confirm(t("Void this entry?")))
                                void run("void", {
                                  id: x.id,
                                  reason: new FormData(e.currentTarget).get(
                                    "reason",
                                  ),
                                });
                            }}
                          >
                            <label>
                              {t("Reason")}
                              <input name="reason" maxLength={200} required />
                            </label>
                            <button>{t("Void entry")}</button>
                          </form>
                        </details>
                      )
                    )}
                  </div>
                ))}
              </>
            )
          )}
        </fieldset>
      )}
      {printable &&
        createPortal(
          <div className="accounts accountPaper space-y-4">
            <h2>{name}</h2>
            {printable === "summary" ? report : receipt(printable)}
            <small>SocietyShield</small>
          </div>,
          document.body,
        )}
    </article>
  );
}
