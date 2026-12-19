import { useEffect, useRef, useState } from "react";
const key = import.meta.env.VITE_GOOGLE_MAPS_KEY;
type Place = {
  displayName: string;
  formattedAddress: string;
  fetchFields: (options: { fields: string[] }) => Promise<unknown>;
};
type Places = {
  PlaceAutocompleteElement: new (options: {
    includedRegionCodes: string[];
  }) => HTMLElement;
};
let loader: Promise<Places> | undefined;
function places() {
  return (loader ??= new Promise<Places>((resolve, reject) => {
    const script = document.createElement("script");
    script.referrerPolicy = "strict-origin-when-cross-origin";
    script.src =
      "https://maps.googleapis.com/maps/api/js?libraries=places&v=weekly&key=" +
      encodeURIComponent(key);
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
export function Register({
  save,
}: {
  save: (title: string, address: string, underway: boolean) => Promise<void>;
}) {
  const [name, setName] = useState(""),
    [address, setAddress] = useState(""),
    [busy, setBusy] = useState(false),
    [failed, setFailed] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!key) return;
    let active = true;
    void places()
      .then(({ PlaceAutocompleteElement }) => {
        if (!active) return;
        const widget = new PlaceAutocompleteElement({
          includedRegionCodes: ["in"],
        });
        widget.setAttribute("placeholder", "Search society name on Google");
        widget.addEventListener("gmp-select", async (e) => {
          try {
            const place = (
              e as Event & { placePrediction: { toPlace: () => Place } }
            ).placePrediction.toPlace();
            await place.fetchFields({
              fields: ["displayName", "formattedAddress"],
            });
            if (active) {
              setName(place.displayName ?? "");
              setAddress(place.formattedAddress ?? "");
            }
          } catch {
            setFailed(true);
          }
        });
        host.current?.replaceChildren(widget);
      })
      .catch(() => setFailed(true));
    return () => {
      active = false;
    };
  }, []);
  return (
    <article>
      <h2>Register your society</h2>
      <p>You’ll become its administrator. Next, add wings, floors and flats.</p>
      <div ref={host} />
      {failed && <p>Search unavailable. Enter the address manually.</p>}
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
          Society name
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
            Check on Google Maps ↗
          </a>
        )}
        <label className="block mt-4">
          Full address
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
          I confirm the name and address are correct
        </label>
        <label className="block">
          <input type="checkbox" name="underway" /> Redevelopment is already
          underway
        </label>
        <button disabled={busy}>Register and set up flats</button>
      </form>
    </article>
  );
}
