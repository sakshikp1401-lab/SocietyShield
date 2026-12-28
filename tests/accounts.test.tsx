// @vitest-environment jsdom
import { it, expect, vi, afterEach } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { Accounts, statementCsv } from "../src/Accounts";
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const data = {
  start: "2026-11-01",
  end: "2026-11-30",
  income: 500,
  expense: 12.5,
  budget: 200,
  summary: [
    { category: "Cleaning", direction: "Expense", amount: 12.5, budget: 200 },
  ],
  ledger: [],
  receipts: ["One", "Two"].map((id) => ({
    id,
    reference: id,
    amount: 250,
    memo: "Monthly",
    posted: "2026-11-03",
    flat: "A · 101",
  })),
};
it("exports category totals without receipt references", () => {
  const csv = statementCsv(data);
  expect(csv).toContain("Cleaning,12.50,200.00");
  expect(csv).toContain("Net cash flow,487.50");
  expect(csv).not.toContain("One");
});
it("limits the print surface to the selected receipt", async () => {
  const db = { rpc: vi.fn(async () => ({ data, error: null })) };
  render(<Accounts db={db as never} admin={false} sid="a" name="Maple" />);
  fireEvent.click(await screen.findByText("Receipts"));
  expect(screen.queryByText("Ledger")).toBeNull();
  const printer = vi.spyOn(window, "print").mockImplementation(() => {
    const text = document.querySelector(".accountPaper")?.textContent;
    expect(text).toContain("One");
    expect(text).not.toContain("Two");
  });
  fireEvent.click(screen.getAllByText("Print receipt")[0]);
  expect(printer).toHaveBeenCalledOnce();
});
it("submits a monthly budget and reloads the report", async () => {
  const db = { rpc: vi.fn(async () => ({ data, error: null })) };
  render(<Accounts db={db as never} admin sid="a" name="Maple" />);
  fireEvent.click(await screen.findByText("+ Budget"));
  fireEvent.change(screen.getByRole("spinbutton"), {
    target: { value: "170" },
  });
  fireEvent.click(screen.getByText("Save"));
  await waitFor(() => expect(db.rpc).toHaveBeenCalledTimes(3));
  expect(db.rpc).toHaveBeenCalledWith("society_accounts", {
    sid: "a",
    op: "Budget",
    details: { month: expect.any(String), amount: "170", category: "Repairs" },
  });
});
