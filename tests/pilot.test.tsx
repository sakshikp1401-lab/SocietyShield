// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, fireEvent, screen } from "@testing-library/react";
import { Home } from "../src/Home";
import { WorkspaceNav } from "../src/WorkspaceNav";
import { SetupGuide } from "../src/App";
afterEach(cleanup);
test("every service can be discovered through the catalogue", () => {
  const { container } = render(<Home />);
  const services = new Set();
  container.querySelectorAll(".catalogHead button").forEach((button) => {
    fireEvent.click(button);
    container
      .querySelectorAll(".catalog button")
      .forEach((card) => services.add(card.getAttribute("aria-label")));
  });
  expect(services.size).toBe(19);
  fireEvent.click(screen.getByRole("button", { name: "Join as a resident" }));
  expect(container.querySelector("#start a")?.getAttribute("href")).toContain(
    "login=1",
  );
});
test("setup guide routes to unfinished tasks and disappears after completion", () => {
  const go = vi.fn();
  const view = render(
    <SetupGuide named flats={false} assigned={false} joined={false} go={go} />,
  );
  fireEvent.click(screen.getByText(/Create wings and flats/));
  expect(go).toHaveBeenCalledWith("members");
  view.rerender(<SetupGuide named flats assigned joined go={go} />);
  expect(view.container.textContent).toBe("");
});
test("changing society removes disabled shortcuts and admin links", () => {
  const props = {
    page: "home" as const,
    go: vi.fn(),
    flat: "B 102",
    selector: null,
    children: null,
  };
  const view = render(
    <WorkspaceNav {...props} admin name="Orchid" role="admin" />,
  );
  expect(view.container.querySelectorAll(".navSection a").length).toBe(19);
  view.rerender(
    <WorkspaceNav
      {...props}
      admin={false}
      name="Cedar"
      role="member"
      disabled={["chat", "announcements", "safety"]}
    />,
  );
  expect(view.container.querySelectorAll(".navSection a").length).toBe(15);
  expect(view.container.querySelector('a[href="?page=members"]')).toBeNull();
  expect(view.container.querySelector(".quickDock")?.textContent).not.toMatch(
    /Chat|Updates/,
  );
  expect(screen.queryByText("SOS")).toBeNull();
});
