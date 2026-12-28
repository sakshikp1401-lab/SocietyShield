// @vitest-environment jsdom
import { it, expect, vi, afterEach } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { ResidentServices } from "../src/ResidentServices";
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it("does not send a resident SOS without confirmation", async () => {
  const rpc = vi.fn(async () => ({ data: { calls: [] }, error: null }));
  render(
    <ResidentServices
      role="member"
      sid="s"
      kind="safety"
      db={{ rpc } as never}
    />,
  );
  expect(screen.getByText("Call 112").getAttribute("href")).toBe("tel:112");
  const send = await screen.findByText("Send SOS");
  fireEvent.change(screen.getByLabelText("Where do you need help?"), {
    target: { value: "Test lobby" },
  });
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  fireEvent.click(send);
  expect(rpc).toHaveBeenCalledTimes(1);
  confirm.mockReturnValue(true);
  fireEvent.click(send);
  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith("resident_services", {
      sid: "s",
      op: "raise",
      details: {
        kind: "safety",
        place: "Test lobby",
        category: "Medical emergency",
      },
    }),
  );
});
it("allows guards to record attendance without editing the assignment", async () => {
  const rpc = vi.fn(async () => ({
    data: {
      staff: [
        {
          id: "worker",
          label: "Test worker",
          flat: "A 101",
          job: "Cook",
          visits: [],
          status: "Approved",
          canRemove: false,
        },
      ],
    },
    error: null,
  }));
  render(
    <ResidentServices
      role="guard"
      sid="s"
      kind="helpers"
      db={{ rpc } as never}
    />,
  );
  fireEvent.click(await screen.findByText("Check in"));
  expect(screen.queryByText("Remove assignment")).toBeNull();
  expect(screen.queryByText("Add staff")).toBeNull();
  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith("resident_services", {
      sid: "s",
      op: "in",
      details: { kind: "helpers", id: "worker" },
    }),
  );
});
