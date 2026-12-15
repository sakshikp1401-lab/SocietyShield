// @vitest-environment jsdom
import { test, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import App from "../src/App";
test("fictional preview is labelled and separate from sign-in", () => {
  render(<App />);
  fireEvent.click(screen.getByText(/Explore a sample/));
  expect(screen.getByText(/FICTIONAL PREVIEW/)).toBeTruthy();
  expect(screen.queryByText("Grant access")).toBeNull();
  expect(screen.getByText("Delayed")).toBeTruthy();
  expect(screen.getByText(/Tender review minutes · v1/)).toBeTruthy();
  fireEvent.click(screen.getByText("Document vault"));
  fireEvent.click(screen.getByText(/Version history/));
  expect(screen.getByText(/Tender review minutes · v1/)).toBeTruthy();
  expect(screen.getAllByText(/Tender review minutes · v2/)).toHaveLength(2);
  fireEvent.change(screen.getByLabelText("Filter category"), {
    target: { value: "Report" },
  });
  expect(screen.getByText(/No matching/)).toBeTruthy();
  fireEvent.click(screen.getByText("Activity log"));
  expect(screen.getAllByText("Document published")).toHaveLength(2);
  expect(screen.queryByText("Upload new version")).toBeNull();
  fireEvent.click(screen.getByText("Exit preview"));
  expect(screen.getByText("Member access")).toBeTruthy();
});
