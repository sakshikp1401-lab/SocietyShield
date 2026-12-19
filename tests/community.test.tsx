// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { test, vi, expect, afterEach } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { noticeGroups, type Notice } from "../src/Services";
import { Directory, MyHousehold } from "../src/Directory";
import { NoticeText, versions } from "../src/NoticeText";
import { Language } from "../src/language";
import { Home } from "../src/Home";
afterEach(() => {
  const en = screen.queryByRole("button", { name: "English" });
  if (en) fireEvent.click(en);
  cleanup();
  vi.unstubAllGlobals();
});
test("legacy and multiple categories are grouped while Home shows three distinct notices", () => {
  const items = [
    { id: "1", categories: ["Event", "Celebration"] },
    { id: "2", title: "Water · Supply", categories: [] },
    { id: "3", title: "Welcome" },
    { id: "4", title: "More" },
  ] as Notice[];
  const groups = noticeGroups(items, false);
  expect(groups.map(([key]) => key)).toEqual([
    "General",
    "Celebration",
    "Event",
    "Water",
  ]);
  expect(groups[3][1][0].title).toBe("Supply");
  expect(noticeGroups(items, true)[0][1].map((n) => n.id)).toEqual([
    "1",
    "2",
    "3",
  ]);
});
test("author language, original toggle and on-device fallback", async () => {
  const translate = vi.fn(async (s: string) => (s === "Water" ? "पाणी" : "आज"));
  vi.stubGlobal("Translator", {
    availability: async () => "available",
    create: async () => ({ translate, destroy: vi.fn() }),
  });
  render(
    <>
      <Language />
      <NoticeText
        notice={{
          original_language: "en",
          title: "Water",
          body: "Today",
          translations: { hi: { title: "पानी", body: "आज" } },
        }}
      />
    </>,
  );
  fireEvent.click(screen.getByText("हिन्दी"));
  expect(screen.getByText("पानी")).toBeTruthy();
  expect(translate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("मूल देखें"));
  expect(screen.getByText("Water")).toBeTruthy();
  fireEvent.click(screen.getByText("मराठी"));
  expect(await screen.findByText("पाणी")).toBeTruthy();
  expect(translate).toHaveBeenCalledTimes(2);
  const d = new FormData();
  d.set("hiTitle", "पानी");
  expect(versions(d)).toBeNull();
});
test("missing translation keeps the original visible", async () => {
  render(
    <>
      <Language />
      <NoticeText
        notice={{ original_language: "en", title: "Original", body: "Message" }}
      />
    </>,
  );
  fireEvent.click(screen.getByText("मराठी"));
  expect(await screen.findByText(/भाषांतर उपलब्ध नाही/)).toBeTruthy();
  expect(screen.getByText("Message")).toBeTruthy();
});
test("nameplates include co-residents and vacant slots, profile sends only count and society", async () => {
  const rpc = vi.fn(async (name: string) => ({
    data:
      name === "flat_nameplates"
        ? ["Riya", "Ravi"].map((name) => ({ name, building: "x", flat: "101" }))
        : 2,
    error: null,
  }));
  const db = { rpc } as unknown as SupabaseClient;
  render(
    <>
      <Directory
        db={db}
        sid="a"
        blocks={[
          {
            id: "x",
            name: "Test",
            flats: [{ number: "101" }, { number: "102" }],
          },
        ]}
      />
      <MyHousehold sid="a" db={db} flat="Test · 101" />
    </>,
  );
  expect(await screen.findByText("Riya, Ravi")).toBeTruthy();
  expect(screen.getByText("Unassigned")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Number of residents"), {
    target: { value: "5" },
  });
  fireEvent.click(screen.getByText("Save household"));
  expect(await screen.findByText("Household saved.")).toBeTruthy();
  expect(rpc).toHaveBeenCalledWith("my_household", { sid: "a", headcount: 5 });
});
test("public home and service descriptions switch languages", () => {
  render(<Home />);
  fireEvent.click(screen.getByText("मराठी"));
  expect(screen.getByText("तुमच्या सोसायटीसाठी सेवा")).toBeTruthy();
  fireEvent.click(screen.getByText("हिन्दी"));
  expect(screen.getByText("घोषणाएँ")).toBeTruthy();
  expect(screen.queryByText("Announcements")).toBeNull();
});
