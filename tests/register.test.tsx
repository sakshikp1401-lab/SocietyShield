// @vitest-environment jsdom
import { test, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import type { SupabaseClient } from "@supabase/supabase-js";
import Panel from "../src/ParticipationPanel";
import { example } from "../src/participation";
import { sampleDocs } from "../src/records";

test("staff form lists only restricted evidence and clears decisions on absence", async () => {
  const rpc = vi.fn(async () => ({ data: example, error: null }));
  render(
    <Panel
      tab={5}
      staff
      sid="society"
      db={{ rpc } as unknown as SupabaseClient}
      docs={[
        sampleDocs[0],
        { ...sampleDocs[1], restricted: true, title: "Private letter" },
      ]}
      link={() => null}
    />,
  );
  const attendance = await screen.findByLabelText(
    "Attendance",
    {},
    { timeout: 10000 },
  );
  fireEvent.change(screen.getByLabelText("Decision"), {
    target: { value: "Approved" },
  });
  expect(screen.getByText(/Private letter/)).toBeTruthy();
  expect(screen.queryByText(/Tender review minutes/)).toBeNull();
  fireEvent.change(attendance, { target: { value: "Absent" } });
  expect(screen.queryByText("Approved")).toBeNull();
  expect(screen.queryByText(/Private letter/)).toBeNull();
  fireEvent.change(screen.getByLabelText("Member code"), {
    target: { value: "M7" },
  });
  fireEvent.click(screen.getByText("Save entry"));
  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith("record_participation", {
      sid: "society",
      action: "entry",
      input: {
        id: "m",
        code: "M7",
        attendance: "Absent",
        decision: "Unrecorded",
      },
    }),
  );
});
