// @vitest-environment jsdom
import { test, expect, vi, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AuthPanel } from "../src/AuthPanel";
import { workspaceUrl } from "../src/language";
afterEach(cleanup);
const email = "resident@example.invalid",
  password = "Example Only 123";
const click = (text: string) => fireEvent.click(screen.getByText(text));
function fill(name: string, value = password) {
  fireEvent.change(document.querySelector('input[name="' + name + '"]')!, {
    target: { value },
  });
}
function setup(done?: () => void) {
  const ok = () => vi.fn().mockResolvedValue({ error: null });
  const auth = {
    signInWithOtp: ok(),
    signInWithPassword: ok(),
    resetPasswordForEmail: ok(),
    updateUser: ok(),
    resend: ok(),
  };
  render(
    <AuthPanel client={{ auth } as unknown as SupabaseClient} done={done} />,
  );
  return auth;
}
test("verify once then use password", async () => {
  const auth = setup();
  click("Create account");
  fill("email", email);
  expect(document.querySelector('input[type="password"]')).toBeNull();
  click("Create account");
  await screen.findByText(/Check your email to verify/);
  expect(auth.signInWithOtp).toHaveBeenCalledWith({
    email,
    options: { emailRedirectTo: workspaceUrl(), shouldCreateUser: true },
  });
  expect(auth.signInWithPassword).not.toHaveBeenCalled();
  fill("password");
  auth.signInWithPassword.mockResolvedValueOnce({
    error: { code: "invalid_credentials" },
  });
  click("Sign in");
  await screen.findByText(/Check your email and password/);
  expect(auth.signInWithPassword).toHaveBeenCalledWith({ email, password });
  expect(auth.resend).not.toHaveBeenCalled();
});
test("verification resend and recovery", async () => {
  const auth = setup();
  fill("email", email);
  click("Resend verification email");
  await screen.findByText(/Check your email to verify/);
  expect(auth.resend).toHaveBeenCalledWith({
    type: "signup",
    email,
    options: { emailRedirectTo: workspaceUrl() },
  });
  click("Forgot or need to set a password?");
  click("Send password link");
  await screen.findByText(/If you have an account/);
  expect(auth.resetPasswordForEmail).toHaveBeenCalledWith(email, {
    redirectTo: workspaceUrl(),
  });
  expect(auth.updateUser).not.toHaveBeenCalled();
});
test("change current password", async () => {
  const done = vi.fn();
  const auth = setup(done);
  fill("password");
  fill("confirm");
  click("Save password");
  await waitFor(() => expect(done).toHaveBeenCalledOnce());
  expect(auth.updateUser).toHaveBeenCalledWith({ password });
});
test("first sign-in preserves the verified alias after password setup", async () => {
  const auth = {
    signInWithPassword: vi.fn().mockResolvedValue({ error: null }),
  };
  const alias = "test+flat@example.invalid";
  render(
    <AuthPanel
      client={{ auth } as unknown as SupabaseClient}
      setupEmail={alias}
    />,
  );
  expect((screen.getByDisplayValue(alias) as HTMLInputElement).readOnly).toBe(
    true,
  );
  fill("password");
  click("Sign in");
  await waitFor(() =>
    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: alias,
      password,
    }),
  );
});
