import { useState } from "react";
import { createRoot } from "react-dom/client";
import { Register } from "./Places";
import "./style.css";

function MapsPreview() {
  const [key, setKey] = useState("");
  return (
    <main className="mx-auto max-w-xl p-6 space-y-5">
      <h1>SocietyShield · Local Maps test</h1>
      <p>
        Google receives your demo key and searches. This preview saves nothing
        and cannot create a society.
      </p>
      {key ? (
        <>
          <p>
            Type a society name and city. Select a suggestion and check both
            fields.
          </p>
          <button onClick={() => location.reload()}>Clear and restart</button>
          <Register
            demo
            apiKey={key}
            save={async () => alert("Preview complete. Nothing was saved.")}
          />
        </>
      ) : (
        <form
          autoComplete="off"
          onSubmit={(event) => {
            event.preventDefault();
            const field = event.currentTarget.querySelector("input")!;
            setKey(field.value.trim());
            field.value = "";
          }}
        >
          <label>
            Google Maps Demo Key
            <input type="password" autoComplete="off" required />
          </label>
          <button className="mt-4">Test society search</button>
        </form>
      )}
    </main>
  );
}

if (
  import.meta.env.DEV &&
  ["localhost", "127.0.0.1"].includes(location.hostname)
) {
  createRoot(document.getElementById("root")!).render(<MapsPreview />);
}
