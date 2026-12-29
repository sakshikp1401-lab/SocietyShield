// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.doUnmock("@supabase/supabase-js");
  history.replaceState(null, "", "/");
});

test("recovery waits for local sign-out and retries without entering a workspace or saving twice", async () => {
  history.replaceState(null, "", "/app/#type=recovery");
  vi.stubEnv("VITE_SUPABASE_URL", "https://example.invalid");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "test");
  const email = "resident@example.invalid";
  type Listener = (event: string, session: { user: { email: string; id: string } } | null) => void;
  let notify: Listener;
  const rpc = vi.fn();
  const auth = {
    onAuthStateChange(fn: Listener) {
      notify = fn;
      fn("PASSWORD_RECOVERY", { user: { email, id: "resident" } });
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    },
    updateUser: vi.fn().mockResolvedValue({ error: null }),
    signOut: vi.fn().mockResolvedValueOnce({ error: new Error("offline") }).mockImplementation(async () => {
      notify("SIGNED_OUT", null);
      return { error: null };
    }),
  };
  vi.doMock("@supabase/supabase-js", () => ({ createClient: () => ({ auth, rpc }) }));
  const { default: App } = await import("../src/App");
  render(<App />);
  for (const input of document.querySelectorAll('input[type="password"]'))
    fireEvent.change(input, { target: { value: "Fictional sample 781!" } });
  fireEvent.click(screen.getByText("Save password"));
  fireEvent.click(await screen.findByText("Try again"));
  const address = await screen.findByDisplayValue(email);
  expect(address.hasAttribute("readonly")).toBe(true);
  expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  expect(auth.updateUser).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("Save password")).toBeNull();
  expect(rpc).not.toHaveBeenCalled();
}, 60000);
