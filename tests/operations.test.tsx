// @vitest-environment jsdom
import { it, expect, vi, afterEach } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { Operations } from "../src/Operations";
afterEach(cleanup);
it.each(["gate", "billing", "events", "outages"] as const)(
  "member controls for %s",
  async (kind) => {
    const item = {
      id: "test",
      title: "Demo",
      status: {
        gate: "Pending",
        billing: "Unpaid",
        events: "Scheduled",
        outages: "Reported",
      }[kind],
      history: [],
      created: new Date().toISOString(),
      starts: "2099-10-01T12:00:00Z",
      canApprove: true,
      amount: 100,
      due: "2099-10-01",
    };
    const rpc = vi.fn(async () => ({
      data: { items: [item], flats: [] },
      error: null,
    }));
    render(
      <Operations db={{ rpc } as never} kind={kind} role="member" sid="test" />,
    );
    await screen.findByText("Demo");
    expect(screen.queryByText("Record payment")).toBeNull();
    expect(screen.queryByText("Mark restored")).toBeNull();
    expect(screen.queryByText("Check in")).toBeNull();
    if (kind === "gate" || kind === "events") {
      fireEvent.click(
        screen.getByText(kind === "gate" ? "Approve" : /Yes · 0/),
      );
      await waitFor(() =>
        expect(rpc).toHaveBeenCalledWith("society_ops", {
          sid: "test",
          op: kind === "gate" ? "Approved" : "rsvp",
          details: {
            id: "test",
            kind,
            ...(kind === "gate" ? {} : { answer: "Yes" }),
          },
        }),
      );
    }
  },
);
