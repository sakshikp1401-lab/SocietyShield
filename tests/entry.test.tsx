// @vitest-environment jsdom
import { test, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Entry } from "../src/Entry";
test.each(["broken", "", "00000000-0000-4000-8000-000000000019"])("unmatched invite %s does not silently open a workspace", async (id) => {
  history.replaceState(null, "", "/?invite=" + id);
  const rpc = vi.fn().mockResolvedValue({ data: {} });
  render(<Entry client={{ rpc } as unknown as SupabaseClient}>{() => <p>Workspace</p>}</Entry>);
  await screen.findByText("Invitation unavailable");
  expect(screen.queryByText("Workspace")).toBeNull();
  expect(rpc).toHaveBeenCalledTimes(id.length === 36 ? 1 : 0);
  fireEvent.click(screen.getByText("Home"));
  expect(location.search).toBe("");
  expect(screen.getByText("Workspace")).toBeTruthy();
});
afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
});
test("invite hides workspace until password save and server acceptance", async () => {
  const id = "00000000-0000-4000-8000-000000000019";
  history.replaceState(null, "", "/?invite=" + id);
  const rpc = vi
    .fn()
    .mockResolvedValueOnce({ data: { password: true } })
    .mockResolvedValueOnce({ data: { society: "Garden" } });
  const updateUser = vi
    .fn()
    .mockResolvedValueOnce({ error: { message: "Not saved" } })
    .mockResolvedValueOnce({ error: null });
  const client = {
    rpc,
    auth: { updateUser, signOut: vi.fn().mockResolvedValue({ error: null }) },
  } as unknown as SupabaseClient;
  render(<Entry client={client}>{(sid) => <p>Workspace {sid}</p>}</Entry>);
  await screen.findByText("Set your password to join");
  expect(screen.queryByText(/Workspace/)).toBeNull();
  for (const field of document.querySelectorAll("input"))
    fireEvent.change(field, { target: { value: "Fictional test only" } });
  fireEvent.click(screen.getByText("Save password"));
  await screen.findByText("Not saved");
  expect(rpc).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(/Workspace/)).toBeNull();
  fireEvent.click(screen.getByText("Save password"));
  await vi.waitFor(() =>
    expect(client.auth.signOut).toHaveBeenCalledWith({ scope: "local" }),
  );
  cleanup();
  render(<Entry client={client}>{(sid) => <p>Workspace {sid}</p>}</Entry>);
  await screen.findByText("Workspace Garden");
  expect(rpc).toHaveBeenLastCalledWith("enter_workspace", {
    invitation_id: id,
  });
  expect(location.search).toBe("");
});
