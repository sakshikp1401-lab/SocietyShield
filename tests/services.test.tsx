import Project from "../src/Project";
// @vitest-environment jsdom
import { test, expect, vi, afterEach } from "vitest";
import { cleanup, render, fireEvent, screen } from "@testing-library/react";
import { Register } from "../src/Places";
import { Home } from "../src/Home";
import { Tenure } from "../src/Services";
afterEach(cleanup);
test("homepage sends visitors to email registration and keeps the tour", () => {
  render(<Home />);
  expect(screen.getByText("Log in").getAttribute("href")).toContain("?login=1");
  expect(screen.getByText("Sign up").getAttribute("href")).toContain("?join=1");
  expect(screen.getByText("Join SocietyShield").getAttribute("href")).toContain(
    "?join=1",
  );
  expect(
    screen.getByText(/Explore the redevelopment demo/).getAttribute("href"),
  ).toContain("/demo/");
});
test("registration requires reconfirming changed addresses", async () => {
  const save = vi.fn().mockResolvedValue(undefined);
  render(<Register save={save} />);
  const fill = (name: string, value: string) =>
    fireEvent.change(screen.getByLabelText(name), { target: { value } });
  fill("Society name", "Fictional Gardens");
  fill("Full address", "Sample Street 1");
  const confirm = () => screen.getByLabelText(/I confirm/);
  fireEvent.click(confirm());
  fill("Full address", "Sample Street 2");
  fireEvent.click(screen.getByText("Submit for approval"));
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(confirm());
  fireEvent.click(screen.getByText("Submit for approval"));
  expect(save).toHaveBeenCalledWith(
    "Fictional Gardens",
    "Sample Street 2",
    false,
  );
});
test("committee title and rental authority are independent", () => {
  render(<Tenure role="committee" flat="A · 101" />);
  expect(screen.getByLabelText(/Flat is rented/)).toBeTruthy();
  expect(screen.getByLabelText("Committee position")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Occupancy"), {
    target: { value: "tenant" },
  });
  expect(screen.queryByLabelText(/Flat is rented/)).toBeNull();
});

test("basic workspace includes documents and omits redevelopment", () => {
  render(<Project basic />);
  expect(screen.getByText("Document vault")).toBeTruthy();
  expect(screen.queryByText("Compare offers")).toBeNull();
});

import { NoticeCategories } from "../src/Services";
test("an announcement can have multiple categories", () => {
  const { container } = render(
    <form>
      <NoticeCategories />
    </form>,
  );
  fireEvent.click(screen.getByLabelText("Community event"));
  fireEvent.click(screen.getByLabelText("Water supply"));
  expect(
    new FormData(container.querySelector("form")!).getAll("category"),
  ).toEqual(["Event", "Water"]);
});

test("all service cards open distinct details and dismiss", { timeout: 60000 }, () => {
  const show = vi.fn(function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  });
  const close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  });
  const proto = HTMLDialogElement.prototype;
  const before = [proto.showModal, proto.close] as const;
  proto.showModal = show;
  proto.close = close;
  try {
    render(<Home />);
    const content = new Set<string>();
    for (const filter of document.querySelectorAll(".catalogHead button")) {
      fireEvent.click(filter);
      for (const card of document.querySelectorAll(
        '.catalog [aria-haspopup="dialog"]',
      )) {
        fireEvent.click(card);
        const dialog = screen.getByRole("dialog", {
          name: card.getAttribute("aria-label")!,
        });
        expect(dialog.querySelectorAll("p")).toHaveLength(2);
        content.add(dialog.querySelector("p")!.textContent!);
        fireEvent.click(screen.getByLabelText("Close details"));
        fireEvent(dialog, new Event("close"));
        expect(screen.queryByRole("dialog")).toBeNull();
      }
    }
    expect(content.size).toBe(19);
    expect(screen.getByAltText("SocietyShield")).toBeTruthy();
  } finally {
    [proto.showModal, proto.close] = before;
  }
});

test("footer contacts use public email and Indian phone links", () => {
  vi.stubEnv("VITE_CONTACT_EMAIL", "hello@example.invalid");
  vi.stubEnv("VITE_CONTACT_PHONE", "0000000000");
  try {
    render(<Home />);
    const footer = screen.getByRole("contentinfo");
    expect(
      footer.querySelector('a[href="mailto:hello@example.invalid"]'),
    ).toBeTruthy();
    expect(footer.querySelector('a[href="tel:+910000000000"]')).toBeTruthy();
  } finally {
    vi.unstubAllEnvs();
  }
});
test("install choices include the signed Android download and web app help", () => {
  render(<Home />);
  const dialog = document.querySelector(
    "dialog.installSheet",
  ) as HTMLDialogElement;
  expect(dialog.querySelector("a")?.getAttribute("href")).toMatch(
    /android-v1\.5\/SocietyShield\.apk$/,
  );
  expect(dialog.textContent).toContain("Add to Home Screen");
  expect(screen.getByRole("button", { name: "Get the app" })).toBeTruthy();
});

test("installed Android app hides the redundant install dialog", () => {
  const ua = vi
    .spyOn(navigator, "userAgent", "get")
    .mockReturnValue("WebView SocietyShield/1.");
  try {
    render(<Home />);
    expect(screen.queryByRole("button", { name: "Get the app" })).toBeNull();
  } finally {
    ua.mockRestore();
  }
});
