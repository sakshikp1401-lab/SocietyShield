// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Wings, wingName, flatNumbers } from "../src/Wings";
import Project from "../src/Project";
import { Members } from "../src/Members";
afterEach(cleanup);
test("selecting a flat preselects it for invitation and links an active account", async () => {
  const rpc = vi.fn(async () => ({
    data: {
      pending: [],
      members: [{ id: "resident", name: "Demo Resident", role: "member" }],
    },
    error: null,
  }));
  const db = {
    rpc,
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null, error: null }),
            }),
          }),
          order: () => ({ range: async () => ({ data: [], error: null }) }),
        }),
      }),
    }),
  } as unknown as SupabaseClient;
  render(
    <Members
      db={db}
      sid="society"
      name="Sample"
      reload={() => {}}
      blocks={[
        {
          id: "wing",
          name: "Lotus",
          flats: [{ number: "101" }, { number: "102" }],
        },
      ]}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "102" }));
  await screen.findByRole(
    "option",
    { name: /Demo Resident/ },
    { timeout: 10000 },
  );
  fireEvent.click(
    screen.getByText("Add member", { exact: false, selector: "summary" }),
  );
  expect(
    (screen.getByLabelText("Flat (optional)") as HTMLSelectElement).value,
  ).toBe("1");
  fireEvent.change(screen.getByLabelText("Choose member"), {
    target: { value: "resident" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Assign Lotus · 102" }));
  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith("assign_unit", {
      sid: "society",
      person: "resident",
      wing: "wing",
      unit: "102",
    }),
  );
}, 20000);
test("preview mixed custom wings, back and save once", async () => {
  const rpc = vi.fn(async () => ({ error: null })),
    done = vi.fn();
  render(
    <Wings
      db={{ rpc } as unknown as SupabaseClient}
      sid="a"
      existing={[]}
      done={done}
    />,
  );
  const change = (el: HTMLElement, value: string) =>
    fireEvent.change(el, { target: { value } });
  change(screen.getByLabelText("Number of wings"), "2");
  change(screen.getByLabelText("Wing names"), "custom");
  change(screen.getByLabelText("Wing 1"), "Rose");
  change(screen.getByLabelText("Wing 2"), "Lotus");
  fireEvent.click(screen.getByLabelText("Same layout for every wing"));
  change(screen.getAllByLabelText("Floors")[1], "2");
  change(screen.getAllByLabelText("First floor number")[1], "0");
  change(screen.getAllByLabelText("Flats per floor")[1], "3");
  fireEvent.click(screen.getByText("Preview flats"));
  expect(screen.getByText("2 wings · 26 flats")).toBeTruthy();
  expect(screen.getByText("G01 · G02 · G03")).toBeTruthy();
  expect(rpc).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Edit layout"));
  expect((screen.getByLabelText("Wing 1") as HTMLInputElement).value).toBe(
    "Rose",
  );
  fireEvent.click(screen.getByText("Preview flats"));
  fireEvent.click(screen.getByText("Create flats"));
  await waitFor(() => expect(done).toHaveBeenCalledOnce());
  expect(rpc).toHaveBeenCalledWith("setup_wings", {
    sid: "a",
    wings: [
      { name: "Rose", floors: 5, perFloor: 4, start: 1 },
      { name: "Lotus", floors: 2, perFloor: 3, start: 0 },
    ],
  });
  expect(wingName(26)).toBe("AA");
  expect(
    flatNumbers({ name: "B", start: 1, floors: 10, perFloor: 12 })[9][11],
  ).toBe("1012");
});
test("Hindi covers timeline, comparison and sharing and returns to English", () => {
  render(<Project />);
  fireEvent.click(screen.getByText("हिन्दी"));
  expect(screen.getByText("प्रारंभिक आम सभा")).toBeTruthy();
  fireEvent.click(screen.getByText("प्रस्तावों की तुलना"));
  expect(screen.getByText("उल्लेख नहीं है")).toBeTruthy();
  fireEvent.click(screen.getByText("साझा करें"));
  expect(screen.getByText("सारांश कॉपी करें")).toBeTruthy();
  fireEvent.click(screen.getByText("English"));
});
