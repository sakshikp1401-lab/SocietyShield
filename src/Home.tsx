import { tr, Language, useLanguage } from "./language";
import { InstallApp } from "./InstallApp";
import { useEffect, useRef, useState } from "react";
import { Brand, Footer } from "./Brand";
import {
  X,
  ArrowUpRight,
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
const details: Record<string, string[]> = {
  Announcements: [
    "Any resident can post an update for the society. Choose several categories when an announcement covers more than one topic.",
    "Neighbours see who posted it, their assigned flat when available, and the time. Recent updates also appear on Home.",
  ],
  "Members & tenants": [
    "Admins invite residents by email and assign their flat, occupancy and society role. Committee members can have a position such as secretary or treasurer.",
    "New residents set a password before signing in. Owners with rental permission can invite their tenants.",
  ],
  "Wings & flats": [
    "Enter wing names, floors and flats per floor. Set a different layout for each wing and preview the numbers before creating the directory.",
    "Select a flat to assign a named resident. Admins can record the household type and number of occupants separately from app accounts.",
  ],
  Redevelopment: [
    "Follow eight stages, review competing developer offers and ask questions about individual proposals. Track meeting attendance, approvals and consent documents.",
    "Compare promised milestones with reported progress and supporting documents. An admin can request access when the society is ready.",
  ],
  "Electricity updates": [
    "Look for MSEB notices about planned maintenance or interruptions. Include the affected wings and expected restoration time when you post an update.",
    "Residents can share local reports. Automatic utility alerts require a connected provider feed.",
  ],
  "Water supply": [
    "Share changes to supply hours, tank cleaning schedules and temporary interruptions on the community board.",
    "Society admins can request optional tank monitoring. Sensor alerts require connected hardware.",
  ],
  "Document vault": [
    "Search by title or category to find meeting minutes, reports and agreements. Review earlier versions when a file changes.",
    "Admins and committee members upload PDFs and decide which files residents can see. Restricted files stay within the committee and admin team.",
  ],
  "Society location": [
    "During registration, search by society name and city. Pick a suggestion, check the address and correct it before confirming.",
    "If a building is missing from search, enter the address manually. Residents can open directions from Society details.",
  ],
  "Activity history": [
    "Open Activity log under Documents to review recorded changes in your society.",
    "Use the dates and entries to follow updates and check when records were added. Access to restricted documents remains limited.",
  ],
};
type Service = (typeof services)[number];
function ServiceDialog({
  service,
  close,
}: {
  service: Service;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [Icon, title] = service;
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="serviceDialog"
      aria-labelledby="serviceTitle"
      onClose={close}
      onClick={(e) => {
        if (e.target === ref.current) ref.current.close();
      }}
    >
      <div>
        <div className="flex justify-between items-center">
          <Icon className="serviceIcon" />
          <button
            aria-label={tr("Close details")}
            onClick={() => ref.current?.close()}
          >
            <X size={21} />
          </button>
        </div>
        <h2 id="serviceTitle">{tr(title)}</h2>
        {details[title].map((text) => (
          <p key={text}>{tr(text)}</p>
        ))}
        <a className="cta" href={workspaceUrl() + "?join=1"}>
          {tr("Join SocietyShield")} <ArrowRight size={18} />
        </a>
      </div>
    </dialog>
  );
}
function Skyline() {
  return (
    <svg className="skyline" viewBox="0 0 510 370" aria-hidden="true">
      <defs>
        <linearGradient id="face" x2="0" y2="1">
          <stop stopColor="#d7fffa" />
          <stop offset="1" stopColor="#56bdbf" />
        </linearGradient>
        <pattern
          id="windows"
          width="28"
          height="34"
          patternUnits="userSpaceOnUse"
        >
          <rect width="16" height="21" x="6" y="5" rx="1" fill="#124566" />
          <path d="M14 5v21" stroke="#6aabb5" />
          <path d="M2 22h24v6H2" fill="#e6fffa" />
        </pattern>
      </defs>
      <circle cx="321" cy="163" r="145" fill="#35dfd4" opacity=".09" />
      <circle
        cx="321"
        cy="163"
        r="121"
        fill="none"
        stroke="#9cfff5"
        opacity=".24"
      />
      <circle cx="363" cy="85" r="39" fill="#baf5e9" />
      {[38, 98, 405, 459].map((x, i) => (
        <path
          key={x}
          d={"M" + x + " 365v-" + [125, 174, 202, 137][i] + "h54V365Z"}
          fill="#20617a"
        />
      ))}
      {[
        [176, 50, 112],
        [325, 155, 84],
        [65, 180, 84],
      ].map(([x, y, w]) => (
        <g key={x} transform={"translate(" + x + " " + y + ")"}>
          <path d={"M" + w + " 0l42 20v340H" + w} fill="#157d8d" />
          <rect width={w} height="342" fill="url(#face)" />
          <rect width={w} y="12" height="316" fill="url(#windows)" />
          <path
            d={"M-5 0h" + (w + 5) + "l45 20"}
            stroke="#7ae4db"
            strokeWidth="7"
            fill="none"
          />
          {Array.from({ length: 8 }, (_, i) => (
            <rect
              key={i}
              x={w + 11}
              y={34 * i + 34}
              height="16"
              width="10"
              fill="#084267"
            />
          ))}
        </g>
      ))}
      <path d="M0 370Q120 305 274 337T510 290V370Z" fill="#072641" />
      {[46, 99, 169, 306, 421, 470].map((x, i) => (
        <g key={x}>
          <ellipse
            cx={x}
            cy={317 - (i % 3) * 10}
            rx={19 + (i % 2) * 6}
            ry={39 + (i % 3) * 8}
            fill={i % 2 ? "#0ea5a5" : "#076476"}
          />
          <path d={"M" + x + " 310v56"} stroke="#07354f" strokeWidth="4" />
        </g>
      ))}
      <path d="M0 370Q190 328 510 365V370" fill="#0e5164" />
    </svg>
  );
}
export function Home() {
  useLanguage();
  const base = workspaceUrl();
  const [active, select] = useState<Service | null>(null);
  return (
    <div className="welcome">
      <header>
        <Brand />
        <Language />
        <nav aria-label={tr("Main navigation")}>
          <a href="#services">{tr("Services")}</a>
          <a className="contactNav" href="#contact">
            {tr("Contact")}
          </a>
          <InstallApp />
          <a href={base + "?login=1"}>{tr("Log in")}</a>
          <a className="cta" href={base + "?join=1"}>
            {tr("Sign up")}
          </a>
        </nav>
      </header>
      <main>
        <section className="welcomeHero">
          <div>
            <small>{tr("Cooperative housing · Maharashtra")}</small>
            <h1>
              {tr("Your society,")}
              <br />
              <em>{tr("in one place.")}</em>
            </h1>
            <p>
              {tr(
                "Catch up on neighbourhood news, find society documents and follow redevelopment from the first proposal to possession.",
              )}
            </p>
            <div className="heroLinks">
              <a className="cta" href={base + "?join=1"}>
                {tr("Join SocietyShield")} <ArrowRight size={18} />
              </a>
              <a href={new URL("../demo/", base).href}>
                {tr("Explore the redevelopment demo")}
              </a>
            </div>
          </div>
          <Skyline />
        </section>
        <h2 id="services">{tr("Services for your society")}</h2>
        <section
          className="catalog grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          aria-labelledby="services"
        >
          {services.map((service) => {
            const [Icon, title, description] = service;
            return (
              <button
                type="button"
                key={title}
                aria-haspopup="dialog"
                aria-label={tr(title)}
                onClick={() => select(service)}
              >
                <Icon className="serviceIcon" />
                <ArrowUpRight className="serviceArrow" size={20} />
                <strong>{tr(title)}</strong>
                <span>{tr(description)}</span>
              </button>
            );
          })}
        </section>
      </main>
      <Footer />
      {active && <ServiceDialog service={active} close={() => select(null)} />}
    </div>
  );
}
