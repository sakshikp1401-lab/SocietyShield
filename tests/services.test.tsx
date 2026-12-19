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
  fireEvent.click(screen.getByText("Register and set up flats"));
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(confirm());
  fireEvent.click(screen.getByText("Register and set up flats"));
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
