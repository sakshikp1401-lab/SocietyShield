import { Brand, Footer } from "./Brand";
import {
  tr,
  hindi,
  hiStages,
  Language,
  useLanguage,
  workspaceUrl,
} from "./language";
import { createRoot } from "react-dom/client";
import { ExternalLink } from "lucide-react";
import Project from "./Project";
import "./style.css";
import "./judge.css";
import "./brand.css";

function Release() {
  useLanguage();
  return (
    <>
      <header>
        <Brand />
        {location.protocol !== "file:" && (
          <a href="../app/?login=1">{tr("Sign in")}</a>
        )}
        <a
          href="https://github.com/sakshikp1401-lab/SocietyShield"
          rel="noreferrer"
          target="_blank"
        >
          {tr("Source & setup")} <ExternalLink size={16} />
        </a>
      </header>
      <main>
        <small>
          {hindi()
            ? "काल्पनिक सोसायटी · केवल देखने के लिए"
            : tr("FICTIONAL SOCIETY · READ-ONLY DEMO")}
        </small>
        <h1>Sahyadri Gardens CHS</h1>
        <p className="intro">
          {tr(
            "Track redevelopment decisions, compare offers and see what still needs an answer.",
          )}
        </p>
        <Project guided />
      </main>
      <Footer />
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Release />);
