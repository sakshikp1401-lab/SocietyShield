// @vitest-environment jsdom
import { it, expect, vi, afterEach } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { Parking } from "../src/Parking";
afterEach(cleanup);
it.each(["member", "admin", "committee"])(
  "parking actions for %s",
  async (role) => {
    const rpc = vi.fn(async () => ({
      error: null,
      data: {
        slots: [
          { id: "v", label: "V1", visitor: true, occupied: false },
          {
            id: "r",
            label: "P1",
            reserved: true,
            mine: true,
            flat: "A · 201",
            occupied: false,
          },
        ],
        home: "201",
        flats: [{ wing: "a", unit: "201", label: "A · 201" }],
        vehicles: [],
      },
    }));
    render(<Parking db={{ rpc } as never} sid="test" role={role} />);
    await screen.findByText(/P1/);
    expect(Boolean(screen.queryByText("Add space"))).toBe(role === "admin");
    expect(Boolean(screen.queryByText("Visitor parking"))).toBe(
      role !== "member",
    );
    fireEvent.click(
      screen.getByText(role === "member" ? "Vehicles" : "Visitor parking"),
    );
    fireEvent.change(screen.getByLabelText("Vehicle number"), {
      target: { value: "DEMO01" },
    });
    if (role !== "member") {
      fireEvent.change(screen.getByLabelText("Flat"), {
        target: { value: "0" },
      });
      fireEvent.change(screen.getByLabelText("Space"), {
        target: { value: "v" },
      });
    }
    fireEvent.click(
      screen.getByText(role === "member" ? "Register vehicle" : "Check in"),
    );
    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith("parking_desk", {
        sid: "test",
        op: role === "member" ? "register" : "visit",
        details: {
          plate: "DEMO01",
          wheels: "2",
          ...(role === "member" ? {} : { wing: "a", unit: "201", slot: "v" }),
        },
      }),
    );
  },
);
