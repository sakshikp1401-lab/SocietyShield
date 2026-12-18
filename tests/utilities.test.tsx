// @vitest-environment jsdom
import { test, expect, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Utilities } from "../src/Utilities";

test("a new reading notifies once, without replaying old alerts", async () => {
  const notify = vi.fn();
  class FakeNotification {
    static permission = "granted";
    constructor(title: string, options: NotificationOptions) {
      notify(title, options.body);
    }
  }
  vi.stubGlobal("Notification", FakeNotification);
  vi.stubGlobal("isSecureContext", true);
  localStorage.setItem("utility-alerts:resident:test", "yes");
  let id = "older";
  const from = (table: string) => {
    const chain = {
      select: () => chain,
      eq: () =>
        table === "utility_state" ? Promise.resolve({ data: [] }) : chain,
      order: () => chain,
      limit: () =>
        Promise.resolve({
          data: [{ id, observed_at: new Date().toISOString(), message: id }],
        }),
    };
    return chain;
  };
  try {
    render(
      <Utilities
        db={{ from } as unknown as SupabaseClient}
        user="resident"
        sid="test"
        water
      />,
    );
    await screen.findByText("older");
    expect(notify).not.toHaveBeenCalled();
    id = "Low tank level";
    fireEvent(document, new Event("visibilitychange"));
    await screen.findByText("Low tank level");
    fireEvent(document, new Event("visibilitychange"));
    await screen.findByText("Low tank level");
    expect(notify).toHaveBeenCalledTimes(1);
  } finally {
    cleanup();
    vi.unstubAllGlobals();
    localStorage.removeItem("utility-alerts:resident:test");
  }
});
