// @vitest-environment jsdom
import { test, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import App from "../src/App";
test("fictional preview is labelled and separate from sign-in", () => {
  history.replaceState(null, "", "/?login=1");
  render(<App />);
  fireEvent.click(screen.getByText(/Explore a sample/));
  expect(screen.getByText(/FICTIONAL PREVIEW/)).toBeTruthy();
  expect(screen.queryByText("Grant access")).toBeNull();
  expect(screen.getByText("Delayed")).toBeTruthy();
  expect(screen.getByText(/Tender review minutes · v1/)).toBeTruthy();
  fireEvent.click(screen.getByText("Document vault"));
  fireEvent.click(screen.getByText("Version history (2)"));
  expect(screen.getByText(/Tender review minutes · v1/)).toBeTruthy();
  expect(screen.getAllByText(/Tender review minutes · v2/)).toHaveLength(2);
  fireEvent.change(screen.getByLabelText("Filter category"), {
    target: { value: "Report" },
  });
  expect(screen.getByText(/No matching/)).toBeTruthy();
  fireEvent.click(screen.getByText("Activity log"));
  expect(screen.getAllByText("Document published")).toHaveLength(5);
  fireEvent.click(screen.getByText("Compare offers"));
  expect(screen.getByText("Not specified")).toBeTruthy();
  expect(screen.getByText("₹0")).toBeTruthy();
  fireEvent.click(screen.getByText("Questions"));
  expect(screen.getByText(/What bank guarantee/)).toBeTruthy();
  fireEvent.click(screen.getByText("Meeting & consent"));
  expect(screen.getByText(/47 of 53/)).toBeTruthy();
  expect(screen.queryByText("Save entry")).toBeNull();
  expect(screen.queryByText("Upload new version")).toBeNull();
  fireEvent.click(screen.getByText("Exit preview"));
  expect(screen.getByText("Member access")).toBeTruthy();
});
