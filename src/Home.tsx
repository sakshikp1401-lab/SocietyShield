import {
  ShieldCheck,
  ArrowRight,
  Building2,
  Droplets,
  Zap,
  ClipboardList,
  Users,
  Megaphone,
  FolderOpen,
  MapPin,
  History,
} from "lucide-react";
import { workspaceUrl } from "./language";
const services = [
  [
    Megaphone,
    "Announcements",
    "Share events, celebrations and important updates with your neighbours.",
  ],
  [
    Users,
    "Members & tenants",
    "Invite residents by flat, record committee positions and manage rented homes.",
  ],
  [
    Building2,
    "Wings & flats",
    "Build the directory floor by floor, even when wings have different layouts.",
  ],
  [
    ClipboardList,
    "Redevelopment",
    "Track eight stages, compare proposals and check promises against evidence.",
  ],
  [
    Zap,
    "Electricity updates",
    "Read MSEB outage and maintenance updates posted by your committee.",
  ],
  [
    Droplets,
    "Water supply",
    "Check supply timings and interruptions. Request the optional sensor service.",
  ],
  [
    FolderOpen,
    "Document vault",
    "Keep agreements, minutes and reports together with version history.",
  ],
  [
    MapPin,
    "Society location",
    "Confirm your society address and get directions with Google Maps.",
  ],
  [
    History,
    "Activity history",
    "Look back at decisions and see when records changed.",
  ],
] as const;
export function Home() {
  const base = workspaceUrl();
  return (
    <div className="welcome">
      <header>
        <strong>
          <ShieldCheck size={30} />
          SocietyShield
        </strong>
        <nav aria-label="Main navigation">
          <a href="#services">Services</a>
          <a href={base + "?login=1"}>Log in</a>
          <a className="signUp" href={base + "?join=1"}>
            Sign up
          </a>
        </nav>
      </header>
      <main className="!my-10">
        <section className="welcomeHero grid md:grid-cols-[1.1fr_1fr] items-center">
          <div className="p-7 lg:p-12">
            <small>COOPERATIVE HOUSING · MAHARASHTRA</small>
            <h1>
              Your society,
              <br />
              <em>in one place.</em>
            </h1>
            <p>
              From today’s water schedule to your next redevelopment meeting,
              stay connected to the people and decisions shaping your home.
            </p>
            <a
              className="inline-flex items-center gap-3 rounded-xl bg-[#075647] text-white py-4 px-5 my-3"
              href={base + "?join=1"}
            >
              Join SocietyShield <ArrowRight size={19} />
            </a>
            <div>
              <a
                className="underline underline-offset-4"
                href={new URL("../demo/", base).href}
              >
                Explore the redevelopment demo
              </a>
            </div>
          </div>
          <svg
            viewBox="0 0 450 400"
            aria-hidden="true"
            className="w-full self-end"
          >
            <circle cx="297" cy="122" r="83" fill="#ffcc76" />
            <path
              fill="#97cbb7"
              d="M0 320 Q160 113 322 247 T480 205 V400 H0Z"
            />
            {[95, 230, 342].map((x, i) => (
              <g
                key={x}
                transform={"translate(" + x + " " + [146, 64, 193][i] + ")"}
              >
                <rect
                  x="-10"
                  y="-10"
                  width="105"
                  height="340"
                  fill={i === 1 ? "#fff8e4" : "#f3b58c"}
                />
                <path d="M95 -10l36 20v310H95" fill="#307970" />
                {Array.from({ length: 6 }, (_, n) => (
                  <g key={n} transform={"translate(0 " + (n * 48 + 8) + ")"}>
                    {[0, 30, 60].map((k) => (
                      <rect
                        key={k}
                        x={k}
                        width="18"
                        height="26"
                        fill="#194952"
                      />
                    ))}
                    <path d="M-4 20h88v9H-4" fill="#68ac99" />
                  </g>
                ))}
              </g>
            ))}
            <path d="M0 371 Q127 330 246 371 T450 342V400H0Z" fill="#1e7262" />
            {[43, 90, 204, 366, 420].map((x, i) => (
              <g key={x}>
                <ellipse
                  cx={x}
                  cy={320 + i * 6}
                  rx="27"
                  ry={60 - i * 5}
                  fill={i % 2 ? "#469474" : "#124f4d"}
                />
                <path
                  d={"M" + x + " 315v74"}
                  stroke="#dfb471"
                  strokeWidth="5"
                />
              </g>
            ))}
          </svg>
        </section>
        <h2 id="services" className="!mt-12">
          Services for your society
        </h2>
        <section className="catalog grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map(([Icon, title, description]) => (
            <article key={title}>
              <Icon size={28} />
              <h3 className="text-xl font-bold mt-4">{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}
