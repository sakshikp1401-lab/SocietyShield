import { test, expect } from "vitest";
import { createHmac } from "node:crypto";
import {
  classify,
  signed,
} from "../supabase/functions/maintenance-payment/verify";
test("webhook checks exact raw bytes", async () => {
  const digest = createHmac("sha256", "fixture").update("sample").digest("hex");
  expect(await signed("sample", digest, "fixture")).toBe(true);
  expect(await signed("changed", digest, "fixture")).toBe(false);
  expect(await signed("sample", "", "fixture")).toBe(false);
});
test("only fully paid matching INR links settle", () => {
  const id = "11111111-1111-1111-1111-111111111111";
  const link = {
    id: "plink_Example",
    reference_id: id + "ab12",
    amount: 80000,
    amount_paid: 80000,
    currency: "INR",
    status: "paid",
    short_url: "https://rzp.io/test",
  };
  expect(classify(link, id)).toBe("settle");
  for (const overrides of [
    { currency: "USD" },
    { amount_paid: 1 },
    { status: "created" },
    { reference_id: "wrong" },
  ])
    expect(() => classify({ ...link, ...overrides }, id)).toThrow();
  expect(classify({ ...link, status: "created", amount_paid: 0 }, id)).toBe(
    "bind",
  );
  expect(() =>
    classify(
      {
        ...link,
        status: "created",
        amount_paid: 0,
        short_url: "https://example.org",
      },
      id,
    ),
  ).toThrow();
});
