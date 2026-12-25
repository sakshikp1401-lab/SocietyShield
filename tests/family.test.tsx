// @vitest-environment jsdom
import { test, vi, expect, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Family } from "../src/Family";
afterEach(cleanup);
const empty = { eligible: true, contacts: [], family: [] };
test("family requests never choose a role or send mail before approval", async () => {
  const rpc = vi.fn().mockResolvedValue({ data: empty });
  const invoke = vi.fn();
  render(
    <Family
      sid="demo"
      flat="A · 101"
      db={{ rpc, functions: { invoke } } as unknown as SupabaseClient}
    />,
  );
  fireEvent.click(await screen.findByText(/Add family member/));
  fireEvent.change(screen.getByLabelText("Full name"), {
    target: { value: "Aster" },
  });
  fireEvent.change(screen.getByLabelText("Email address"), {
    target: { value: "aster@example.org" },
  });
  fireEvent.change(screen.getByRole("combobox"), {
    target: { value: "Sibling" },
  });
  fireEvent.click(screen.getByText("Submit for approval"));
  await screen.findByText("Sent for admin approval.");
  expect(rpc).toHaveBeenCalledWith("family_desk", {
    sid: "demo",
    op: "request",
    details: { name: "Aster", email: "aster@example.org", relation: "Sibling" },
  });
  expect(invoke).not.toHaveBeenCalled();
});
test("approval emails the saved invite and allows retry after a failed dispatch", async () => {
  const data = (state: string) => ({
    data: {
      ...empty,
      family: [
        {
          id: "request",
          host: "Oak",
          name: "Aster",
          state,
          flat: "A · 101",
          relation: "Sibling",
        },
      ],
    },
  });
  const rpc = vi
    .fn()
    .mockResolvedValueOnce(data("Pending"))
    .mockResolvedValueOnce({ data: { delivery: "invite" } })
    .mockResolvedValueOnce(data("Invited"))
    .mockResolvedValueOnce({ data: { delivery: "invite" } })
    .mockResolvedValue(data("Invited"));
  const invoke = vi
    .fn()
    .mockResolvedValueOnce({ error: true })
    .mockResolvedValue({ data: { sent: true } });
  render(
    <Family
      sid="demo"
      review
      db={{ rpc, functions: { invoke } } as unknown as SupabaseClient}
    />,
  );
  fireEvent.click(await screen.findByText("Approve and email"));
  await screen.findByText(/Retry email after/);
  fireEvent.click(await screen.findByText("Retry email"));
  await screen.findByText("Invitation email sent.");
  expect(invoke).toHaveBeenCalledTimes(2);
  expect(invoke).toHaveBeenCalledWith("send-invitation", {
    body: { sid: "demo", id: "invite" },
  });
});
