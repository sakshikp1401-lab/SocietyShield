// @vitest-environment jsdom
import { test, vi, expect } from "vitest";
import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
} from "@testing-library/react";
test.each([undefined, "preview-key"])(
  "Google selection requires confirmation with override %s",
  async (apiKey) => {
    vi.resetModules();
    document.querySelector('script[src*="maps.googleapis.com"]')?.remove();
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
      render(<Register save={save} apiKey={apiKey} />);
      const loader = document.querySelector(
        'script[src*="maps.googleapis.com"]',
      )!;
      expect(loader.getAttribute("src")).toContain(
        "key=" + (apiKey ?? "fictional-key"),
      );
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
  },
);

test("demo waits for three characters and preserves typing on failure", async () => {
  vi.resetModules();
  document.querySelector('script[src*="maps.googleapis.com"]')?.remove();
  const { Register } = await import("../src/Places");
  const searchByText = vi
    .fn()
    .mockRejectedValueOnce({ code: "REQUEST_DENIED" })
    .mockResolvedValue({
      places: [
        {
          displayName: "Garden Court",
          formattedAddress: "Fictional Lane, Pune",
        },
      ],
    });
  vi.stubGlobal("google", { maps: { places: { Place: { searchByText } } } });
  try {
    render(<Register demo apiKey="example" save={vi.fn()} />);
    const input = screen.getByLabelText("Society name and city");
    fireEvent.change(input, { target: { value: "g" } });
    expect(
      document.querySelector('script[src*="maps.googleapis.com"]'),
    ).toBeNull();
    fireEvent.change(input, { target: { value: "Garden" } });
    await waitFor(
      () =>
        expect(
          document.querySelector('script[src*="maps.googleapis.com"]'),
        ).toBeTruthy(),
      { timeout: 4000 },
    );
    fireEvent.load(
      document.querySelector('script[src*="maps.googleapis.com"]')!,
    );
    await screen.findByText(/REQUEST_DENIED/);
    expect(screen.getByDisplayValue("Garden")).toBe(input);
    fireEvent.click(screen.getByText("Retry search"));
    fireEvent.click(
      await screen.findByText("Garden Court", {}, { timeout: 4000 }),
    );
    expect(screen.getByDisplayValue("Fictional Lane, Pune")).toBeTruthy();
  } finally {
    cleanup();
    vi.unstubAllGlobals();
  }
});

test("Geoapify autocomplete selects an Indian address without a Google key", async () => {
  vi.resetModules();
  vi.stubEnv("VITE_GOOGLE_MAPS_KEY", "");
  vi.stubEnv("VITE_GEOAPIFY_KEY", "example");
  const fetchMock = vi
    .fn()
    .mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [{ name: "Lotus Hill", formatted: "Fictional Road, Pune" }],
      }),
    });
  vi.stubGlobal("fetch", fetchMock);
  try {
    const { Register } = await import("../src/Places");
    render(<Register save={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Society name and city"), {
      target: { value: "Lotus" },
    });
    fireEvent.click(
      await screen.findByText("Lotus Hill", {}, { timeout: 5000 }),
    );
    expect(fetchMock.mock.calls[0][0]).toContain("filter=countrycode%3Ain");
    expect(screen.getByDisplayValue("Fictional Road, Pune")).toBeTruthy();
  } finally {
    cleanup();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
