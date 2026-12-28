import "./androidPdf";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./style.css";
import "./brand.css";
import "./pilot.css";
createRoot(document.getElementById("root")!).render(<App />);

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker
      .register(import.meta.env.BASE_URL + "sw.js")
      .catch(() => console.warn("Offline notice unavailable."));
  });
}
