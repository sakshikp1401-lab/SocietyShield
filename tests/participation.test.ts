import { expect, test } from "vitest";
import { checks, example } from "../src/participation";
test("quorum and approvals do not replace physical presence or written records", () => {
  const base = {
    ...example.meetings[0],
    physical: 50,
    video: 17,
    approved: 51,
    consents: 0,
  };
  expect(checks(base).map((c) => c.status)).toEqual([
    "Count reached",
    "Shortfall",
    "Count reached",
  ]);
  expect(
    checks({ ...base, total: 101, recorded: 101 }).map((c) => c.goal),
  ).toEqual([68, 52, 52]);
  expect(
    checks({ ...base, physical: 51, video: 15, approved: 50 }).map(
      (c) => c.status,
    ),
  ).toEqual(["Shortfall", "Count reached", "Shortfall"]);
  expect(
    checks({ ...base, physical: 51, video: 16, approved: 50, unknown: 1 })[2]
      .status,
  ).toBe("Incomplete");
});
