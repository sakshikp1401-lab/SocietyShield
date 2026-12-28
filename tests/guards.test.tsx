// @vitest-environment jsdom
import { it, expect, vi, afterEach } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { GateTools } from "../src/GateTools";
afterEach(cleanup);
it("requires verification before guard admission and has no team controls", async () => {
  const rpc = vi.fn(async (_: string, { op }: { op: string }) => ({
    error: null,
    data:
      op === "check"
        ? { visitor: "Demo", flat: "A · 101" }
        : { team: [], items: [], resident: false },
  }));
  const refresh = vi.fn();
  render(
    <GateTools
      db={{ rpc } as never}
      role="guard"
      sid="a"
      flats={[]}
      refresh={refresh}
    />,
  );
  fireEvent.click(await screen.findByText("Verify visitor pass"));
  expect(screen.queryByText("Security guards")).toBeNull();
  expect(screen.queryByText("Admit visitor")).toBeNull();
  fireEvent.change(screen.getByLabelText("Pass code"), {
    target: { value: "sample" },
  });
  fireEvent.click(screen.getByText("Check pass"));
  fireEvent.click(await screen.findByText("Admit visitor"));
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  expect(rpc).toHaveBeenCalledWith("guard_desk", {
    sid: "a",
    op: "admit",
    details: { code: "sample" },
  });
});
it("shows the QR only for the resident pass", async () => {
  const rpc = vi.fn(async () => ({
    error: null,
    data: {
      resident: true,
      team: [],
      items: [
        {
          id: "fixture",
          kind: "pass",
          code: "test",
          label: "Guest",
          expires: "2099-01-01",
        },
      ],
    },
  }));
  const view = render(
    <GateTools
      db={{ rpc } as never}
      role="member"
      sid="a"
      flats={[]}
      refresh={() => {}}
    />,
  );
  fireEvent.click(await screen.findByText("Visitor pass"));
  expect(view.container.querySelector("svg")).toBeTruthy();
  expect(screen.queryByText("Send alert")).toBeNull();
  expect(screen.queryByText("Log parcel")).toBeNull();
});
