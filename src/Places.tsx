import { tr } from "./language";
import { useEffect, useRef, useState } from "react";
const key = import.meta.env.VITE_GOOGLE_MAPS_KEY;
type Place = {
  displayName: string;
  formattedAddress: string;
  fetchFields: (options: { fields: string[] }) => Promise<unknown>;
};
type Places = {
  Place: {
    searchByText(options: {
      textQuery: string;
      fields: string[];
      maxResultCount: number;
      region: string;
    }): Promise<{ places: Place[] }>;
  };
  PlaceAutocompleteElement: new (options: {
    includedRegionCodes: string[];
  }) => HTMLElement;
};
let loader: Promise<Places> | undefined;
function places(apiKey: string) {
  return (loader ??= new Promise<Places>((resolve, reject) => {
    const script = document.createElement("script");
    script.referrerPolicy = "strict-origin-when-cross-origin";
    script.src =
      "https://maps.googleapis.com/maps/api/js?libraries=places&v=weekly&key=" +
      encodeURIComponent(apiKey);
    script.onerror = reject;
    script.onload = () => {
      const lib = (
        window as unknown as { google?: { maps?: { places?: Places } } }
      ).google?.maps?.places;
      if (lib) resolve(lib);
      else reject();
    };
    document.head.append(script);
  }));
}
function PlaceSearch({
  geo,
  apiKey,
  select,
}: {
  geo: boolean;
  apiKey: string;
  select: (name: string, address: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<
    Pick<Place, "displayName" | "formattedAddress">[]
  >([]);
  const [status, setStatus] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setResults([]);
    setStatus("");
    if (query.trim().length < 3) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setStatus(tr("Searching…"));
      try {
        if (geo) {
          const params = new URLSearchParams({
            text: query.trim(),
            filter: "countrycode:in",
            limit: "5",
            format: "json",
            apiKey,
          });
          const reply = await fetch(
            "https://api.geoapify.com/v1/geocode/autocomplete?" + params,
            { signal: controller.signal },
          );
          if (!reply.ok) throw new Error();
          const data: {
            results: {
              name?: string;
              address_line1: string;
              formatted: string;
            }[];
          } = await reply.json();
          if (!active) return;
          const matches = data.results
            .filter((r) => r.formatted && (r.name || r.address_line1))
            .map((r) => ({
              displayName: r.name || r.address_line1,
              formattedAddress: r.formatted,
            }));
          setResults(matches);
          setStatus(
            matches.length ? "" : tr("No matches. Try adding the city."),
          );
          return;
        }
        const lib = await places(apiKey);
        const response = await lib.Place.searchByText({
          textQuery: query.trim() + ", India",
          fields: ["displayName", "formattedAddress"],
          maxResultCount: 5,
          region: "in",
        });
        if (!active) return;
        setResults(response.places);
        setStatus(
          response.places.length ? "" : tr("No matches. Try adding the city."),
        );
      } catch (error) {
        if (!active) return;
        const code = (error as { code?: unknown } | null)?.code;
        const reason =
          typeof code === "string" && /^[A-Z_]{3,40}$/.test(code)
            ? " (" + code + ")"
            : "";
        setStatus(
          (geo ? tr("Address search failed") : tr("Google search failed")) +
            reason +
            ". " +
            tr("Try again or enter manually."),
        );
      }
    }, 750);
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [apiKey, query, retry, geo]);
  return (
    <>
      <label>
        {tr("Society name and city")}
        <input
          value={query}
          autoComplete="off"
          placeholder={tr("Type at least 3 characters")}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <p role="status">{status}</p>
      {(status.startsWith(tr("Google search failed")) ||
        status.startsWith(tr("Address search failed"))) && (
        <button onClick={() => setRetry(retry + 1)}>
          {tr("Retry search")}
        </button>
      )}
      {results.length > 0 && (
        <div className="placeResults">
          {results.map((place, index) => (
            <button
              type="button"
              key={index}
              onClick={() =>
                select(place.displayName ?? "", place.formattedAddress ?? "")
              }
            >
              <strong>{place.displayName}</strong>
              <span>{place.formattedAddress}</span>
            </button>
          ))}
          <div className="text-right text-sm">
            {geo ? (
              <>
                <a
                  href="https://www.geoapify.com/"
                  target="_blank"
                  rel="noreferrer"
                >
                  Powered by Geoapify
                </a>{" "}
                · ©{" "}
                <a href="https://www.openstreetmap.org/copyright">
                  OpenStreetMap contributors
                </a>
              </>
            ) : (
              "Google Maps"
            )}
          </div>
        </div>
      )}
      <button className="link" onClick={() => select(query, "")}>
        {tr("Enter manually")}
      </button>
    </>
  );
}

export function Register({
  save,
  apiKey = key,
  demo = false,
}: {
  demo?: boolean;
  apiKey?: string;
  save: (title: string, address: string, underway: boolean) => Promise<void>;
}) {
  const [name, setName] = useState(""),
    [address, setAddress] = useState(""),
    [busy, setBusy] = useState(false),
    [failed, setFailed] = useState(false);
  const geo = !demo && !apiKey && import.meta.env.VITE_GEOAPIFY_KEY;
  const [manual, enterManually] = useState(!apiKey && !geo);
  const [searching, loading] = useState(false);
  const revision = useRef(0);
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (demo || !apiKey || manual || failed) return;
    let active = true;
    void places(apiKey)
      .then(({ PlaceAutocompleteElement }) => {
        if (!active) return;
        const widget = new PlaceAutocompleteElement({
          includedRegionCodes: ["in"],
        });
        widget.setAttribute("placeholder", "Type your society name and city");
        widget.setAttribute("aria-label", "Society name");
        widget.addEventListener("gmp-error", () => {
          if (active) setFailed(true);
        });
        widget.addEventListener("gmp-select", async (e) => {
          const request = ++revision.current;
          loading(true);
          try {
            const place = (
              e as Event & { placePrediction: { toPlace: () => Place } }
            ).placePrediction.toPlace();
            await place.fetchFields({
              fields: ["displayName", "formattedAddress"],
            });
            if (active && request === revision.current) {
              setName(place.displayName ?? "");
              setAddress(place.formattedAddress ?? "");
              enterManually(true);
            }
          } catch {
            if (active && request === revision.current) setFailed(true);
          } finally {
            if (active && request === revision.current) loading(false);
          }
        });
        host.current?.replaceChildren(widget);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    const container = host.current;
    return () => {
      active = false;
      container?.replaceChildren();
    };
  }, [manual, failed, apiKey, demo]);
  return (
    <article>
      <h2>{tr("Register your society")}</h2>
      {!demo && (
        <p>
          {tr(
            "After SocietyShield approves your registration, you can add wings, floors and flats.",
          )}
        </p>
      )}
      {(demo || geo) && !manual && (
        <PlaceSearch
          geo={!!geo}
          apiKey={geo || apiKey}
          select={(title, location) => {
            setName(title);
            setAddress(location);
            enterManually(true);
          }}
        />
      )}
      {!demo && !geo && !manual && !failed && (
        <>
          <b>{tr("Society name")}</b>
          <p>
            {tr(
              "Choose your society from the Google suggestions to fill in its name and full address.",
            )}
          </p>
          <div ref={host} />
          {searching && <p role="status">{tr("Getting address…")}</p>}
          <button
            type="button"
            className="link"
            onClick={() => {
              revision.current++;
              loading(false);
              enterManually(true);
            }}
          >
            {tr("Can’t find it? Enter manually")}
          </button>
        </>
      )}
      {manual && (apiKey || geo) && !failed && (
        <button
          type="button"
          className="link"
          onClick={() => enterManually(false)}
        >
          {tr("Search again")}
        </button>
      )}
      {failed && <p>{tr("Search unavailable. Enter the address manually.")}</p>}
      {(manual || failed) && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            setBusy(true);
            const data = new FormData(e.currentTarget);
            try {
              await save(name.trim(), address.trim(), data.has("underway"));
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            {tr("Society name")}
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
              maxLength={120}
            />
          </label>
          {name.trim() && (
            <a
              className="underline"
              href={
                "https://www.google.com/maps/search/?api=1&query=" +
                encodeURIComponent(name.trim() + ", Maharashtra, India")
              }
              target="_blank"
              rel="noreferrer"
            >
              {tr("Check on Google Maps ↗")}
            </a>
          )}
          <label className="block mt-4">
            {tr("Full address")}
            <input
              value={address}
              required
              minLength={5}
              maxLength={350}
              onChange={(e) => setAddress(e.target.value)}
            />
          </label>
          <label className="block">
            <input
              type="checkbox"
              required
              key={JSON.stringify([name, address])}
            />{" "}
            {tr("I confirm the name and address are correct")}
          </label>
          <label className="block">
            <input type="checkbox" name="underway" />{" "}
            {tr("Redevelopment is already underway")}
          </label>
          <button disabled={busy}>{tr("Submit for approval")}</button>
        </form>
      )}
    </article>
  );
}
