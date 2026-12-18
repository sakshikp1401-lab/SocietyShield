// @vitest-environment jsdom
import { test, expect, vi, afterEach } from "vitest";
import {
  waitFor,
  render,
  screen,
  fireEvent,
  cleanup,
} from "@testing-library/react";
import { Members, Inbox } from "../src/Members";
import Project from "../src/Project";
import type { SupabaseClient } from "@supabase/supabase-js";
afterEach(cleanup);
test("invite uses the chosen flat and verified-email acceptance", async () => {
  const member = {
    id: "inv",
    name: "Test Resident",
    email: "demo@example.org",
    role: "member",
    sid: "S",
    expires: "2030-01-01",
  };
  const rpc = vi.fn(async (_name: string, { op }: { op: string }) => ({
    data:
      op === "inbox"
        ? [member]
        : { members: [], pending: op === "invite" ? [member] : [] },
    error: null,
  }));
  const invoke = vi
    .fn()
    .mockResolvedValue({ data: { sent: true }, error: null });
  const db = { rpc, functions: { invoke } } as unknown as SupabaseClient;
  render(
    <Members
      db={db}
      name="Test CHS"
      sid="S"
      blocks={[{ id: "B", name: "B", flats: [{ number: "101" }] }]}
    />,
  );
  fireEvent.click(screen.getByText(/Add member ·/));
  fireEvent.change(screen.getByLabelText("Full name"), {
    target: { value: member.name },
  });
  fireEvent.change(screen.getByLabelText("Member email"), {
    target: { value: member.email },
  });
  fireEvent.change(screen.getByLabelText("Flat (optional)"), {
    target: { value: "0" },
  });
  await waitFor(() =>
    expect((screen.getByText("Add member") as HTMLButtonElement).disabled).toBe(
      false,
    ),
  );
  fireEvent.click(screen.getByText("Add member"));
  expect(await screen.findByText("Copy invitation")).toBeTruthy();
  expect(rpc).toHaveBeenCalledWith(
    "member_desk",
    expect.objectContaining({
      op: "invite",
      details: {
        full_name: member.name,
        email: member.email,
        role: "member",
        occupancy: "owner",
        building: "B",
        flat: "101",
      },
    }),
  );
  expect(await screen.findByText("Invitation email sent.")).toBeTruthy();
  expect(invoke).toHaveBeenCalledWith("send-invitation", {
    body: { sid: "S", id: "inv" },
  });
  invoke.mockResolvedValueOnce({ error: true });
  fireEvent.click(screen.getByText("Resend invitation"));
  expect(await screen.findByText(/Email not confirmed/)).toBeTruthy();
  const join = vi.fn();
  render(<Inbox db={db} join={join} />);
  fireEvent.click(await screen.findByText("Accept invitation"));
  await vi.waitFor(() => expect(join).toHaveBeenCalledWith("S"));
});
test("Marathi navigation, progress, alerts and redacted share", () => {
  render(<Project />);
  fireEvent.click(screen.getByText("मराठी"));
  expect(screen.getByText("विलंब")).toBeTruthy();
  fireEvent.click(screen.getByText("आश्वासने व प्रगती"));
  expect(screen.getByText("नोंदवलेली प्रगती")).toBeTruthy();
  fireEvent.click(screen.getByText("English"));
  fireEvent.click(screen.getByText("Notices"));
  expect(screen.getByText("Tender review update")).toBeTruthy();
  fireEvent.click(screen.getByText("Share"));
  const text = new URL(
    screen.getByText("WhatsApp").getAttribute("href")!,
  ).searchParams.get("text");
  expect(text).toContain("4 of 8 stages complete");
  expect(text).not.toMatch(/Cedar|consent|@|guarantee/);
});
