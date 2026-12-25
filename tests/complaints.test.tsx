// @vitest-environment jsdom
import { it, expect, vi, afterEach } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { Complaints } from "../src/Complaints";
afterEach(cleanup);
it.each(["admin", "committee", "member"])(
  "shows appropriate ticket actions for %s",
  async (role) => {
    const rpc = vi.fn(async (_: string, { op }: { op: string }) => ({
      error: null,
      data:
        op === "list"
          ? {
              staff: [],
              tickets: [
                {
                  id: "one",
                  number: 1,
                  title: "Lobby leak",
                  status: "Open",
                  priority: "Normal",
                  category: "Water",
                  place: "Lobby",
                  assigned: role === "committee",
                  mine: role === "member",
                },
              ],
            }
          : op === "read"
            ? { body: "Wet floor", events: [] }
            : "one",
    }));
    render(<Complaints db={{ rpc } as never} sid="orchard" role={role} />);
    fireEvent.click(await screen.findByText(/Lobby leak/));
    await screen.findByText("Wet floor");
    expect(Boolean(screen.queryByText("Assign"))).toBe(role === "admin");
    expect(Boolean(screen.queryByText("Resolve"))).toBe(role !== "member");
    fireEvent.change(screen.getByLabelText("Add a note"), {
      target: { value: "Checked" },
    });
    fireEvent.click(
      screen.getByText(role === "member" ? "Add update" : "Resolve"),
    );
    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith("complaint_desk", {
        sid: "orchard",
        op: role === "member" ? "comment" : "resolve",
        details: { id: "one", note: "Checked" },
      }),
    );
  },
);
