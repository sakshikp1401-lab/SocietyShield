// @vitest-environment jsdom
import { test, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import App from "../src/App";
test("fictional preview is labelled and separate from sign-in", () => {
  render(<App />);
  fireEvent.click(screen.getByText(/Explore a sample/));
  expect(screen.getByText(/FICTIONAL PREVIEW/)).toBeTruthy();
  expect(screen.queryByText("Grant access")).toBeNull();
  fireEvent.click(screen.getByText("Exit preview"));
  expect(screen.getByText("Member access")).toBeTruthy();
});
