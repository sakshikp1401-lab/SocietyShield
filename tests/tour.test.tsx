// @vitest-environment jsdom
import { test, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Project from "../src/Project";
test("guided release walks through evidence and isolates simulated attendance", () => {
  Element.prototype.scrollIntoView = vi.fn();
  render(<Project guided />);
  expect(screen.getByText("Not specified")).toBeTruthy();
  for (const heading of [
    "Follow the unanswered question",
    "What changed in the minutes?",
    "Was the guarantee delivered?",
    "53 approvals, 47 letters",
  ]) {
    fireEvent.click(screen.getByText("Next"));
    expect(screen.getByText(heading)).toBeTruthy();
  }
  fireEvent.change(screen.getByRole("slider"), { target: { value: "50" } });
  expect(screen.getByText("Shortfall")).toBeTruthy();
  expect(screen.getAllByText("Count reached")).toHaveLength(2);
  fireEvent.click(screen.getByText("Reset example"));
  expect(screen.queryByText("Shortfall")).toBeNull();
  fireEvent.click(screen.getByText("See timeline"));
  expect(screen.getByText("Delayed")).toBeTruthy();
  fireEvent.click(screen.getByText("Start tour"));
  expect(screen.getByText("Not specified")).toBeTruthy();
}, 20000);
