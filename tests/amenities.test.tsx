// @vitest-environment jsdom
import { it, expect, vi, afterEach } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { Amenities } from "../src/Amenities";
afterEach(cleanup);
it("reserves a selected amenity without admin controls", async () => {
  const rpc = vi.fn(async () => ({
    data: {
      venues: [
        {
          id: "v",
          label: "Hall",
          capacity: 12,
          active: true,
          opens: "08:00",
          closes: "19:00",
        },
      ],
      bookings: [],
    },
    error: null,
  }));
  render(<Amenities sid="s" db={{ rpc } as never} admin={false} />);
  await screen.findByText("Reserve space");
  expect(screen.queryByText("Add amenity")).toBeNull();
  fireEvent.change(screen.getByLabelText("Start (IST)"), {
    target: { value: "12:00" },
  });
  fireEvent.change(screen.getByLabelText("End (IST)"), {
    target: { value: "13:00" },
  });
  fireEvent.change(screen.getByLabelText("People"), { target: { value: "5" } });
  fireEvent.change(screen.getByLabelText("Purpose"), {
    target: { value: "Practice" },
  });
  fireEvent.click(screen.getByText("Reserve space"));
  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith("amenity_desk", {
      op: "book",
      sid: "s",
      details: {
        day: expect.any(String),
        venue: "v",
        people: "5",
        purpose: "Practice",
        start: "12:00",
        end: "13:00",
      },
    }),
  );
});
