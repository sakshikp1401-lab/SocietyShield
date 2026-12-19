// @vitest-environment jsdom
import { test, vi, expect } from "vitest";
import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
} from "@testing-library/react";
test("selecting a Google society fills both fields and still requires confirmation", async () => {
  vi.stubEnv("VITE_GOOGLE_MAPS_KEY", "fictional-key");
  try {
    const { Register } = await import("../src/Places");
    const save = vi.fn();
    const widget = document.createElement("div");
    const ctor = vi.fn(function () {
      return widget;
    });
    vi.stubGlobal("google", {
      maps: { places: { PlaceAutocompleteElement: ctor } },
    });
    render(<Register save={save} />);
    const loader = document.querySelector(
      'script[src*="maps.googleapis.com"]',
    )!;
    fireEvent.load(loader);
    await waitFor(() => expect(widget.isConnected).toBe(true));
    expect(ctor).toHaveBeenCalledWith({ includedRegionCodes: ["in"] });
    const fetchFields = vi.fn().mockResolvedValue(undefined);
    fireEvent(
      widget,
      Object.assign(new Event("gmp-select"), {
        placePrediction: {
          toPlace: () => ({
            fetchFields,
            displayName: "Example Gardens",
            formattedAddress: "Test Lane, Pune, India",
          }),
        },
      }),
    );
    await screen.findByDisplayValue("Example Gardens");
    expect(screen.getByDisplayValue("Test Lane, Pune, India")).toBeTruthy();
    fireEvent.click(screen.getByText("Register and set up flats"));
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText(/I confirm/));
    fireEvent.click(screen.getByText("Register and set up flats"));
    expect(save).toHaveBeenCalledWith(
      "Example Gardens",
      "Test Lane, Pune, India",
      false,
    );
  } finally {
    cleanup();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
