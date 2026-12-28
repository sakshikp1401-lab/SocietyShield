import { tr, useLanguage } from "./language";
import logo from "./societyshield.png";
import { Mail, Phone } from "lucide-react";
export function Brand({ signedIn = false }: { signedIn?: boolean }) {
  return (
    <a
      className="brandLogo"
      href={signedIn ? "?page=home" : "?home"}
      aria-label={"SocietyShield · " + tr("Home")}
    >
      <img src={logo} alt="SocietyShield" width="1536" height="1024" />
    </a>
  );
}
export function Footer() {
  useLanguage();
  const email = import.meta.env.VITE_CONTACT_EMAIL;
  const phone = import.meta.env.VITE_CONTACT_PHONE;
  return (
    <footer className="siteFoot" id="contact">
      <div>
        <div>
          © {new Date().getFullYear()}{" "}
          {tr("SocietyShield. All rights reserved.")}
        </div>
        {(email || phone) && (
          <address>
            {email && (
              <a href={"mailto:" + email}>
                <Mail size={17} />
                {email}
              </a>
            )}
            {phone && (
              <a href={"tel:+91" + phone}>
                <Phone size={17} />
                +91 {phone.slice(0, 5)} {phone.slice(5)}
              </a>
            )}
          </address>
        )}
      </div>
      <details className="pilotHelp">
        <summary>{tr("Invitation help & privacy")}</summary>
        <p>
          {tr(
            "Check spam and confirm the invited email with your admin. Never forward sign-in links or passwords.",
          )}
        </p>
        <p>
          {tr(
            "Members can see your name and assigned flat. Ask your admin to correct assignments. Keep private records out of chat and announcements.",
          )}
        </p>
      </details>
    </footer>
  );
}
