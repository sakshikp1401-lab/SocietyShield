import { tr, useLanguage } from "./language";
import logo from "./societyshield.png";
import { Mail, Phone } from "lucide-react";
export function Brand() {
  return (
    <div className="brandLogo">
      <img src={logo} alt="SocietyShield" width="1536" height="1024" />
    </div>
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
    </footer>
  );
}
