import { Neighbourhood } from "./Neighbourhood";
import {
  Receipt,
  Wallet,
  CalendarCheck,
  DoorOpen,
  Car,
  Siren,
  MessageCircle,
  CalendarDays,
} from "lucide-react";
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
    Receipt,
    "Maintenance bills",
    "Check dues and find receipts for recorded payments.",
  ],
  [Wallet, "Society accounts", "Compare income, spending and monthly budgets."],
  [
    CalendarCheck,
    "Amenities",
    "Reserve the hall, gym or terrace and check free times.",
  ],
  [
    DoorOpen,
    "Visitors & gate",
    "Approve guests and share a single-use visitor pass.",
  ],
  [
    Car,
    "Parking & vehicles",
    "Register vehicles and find your allotted space.",
  ],
  [
    Siren,
    "SOS & safety",
    "Request help from society responders and track their reply.",
  ],
  [
    ClipboardList,
    "Complaints & requests",
    "Report a repair with a photo and follow the response.",
  ],
  [
    Users,
    "Domestic staff",
    "Request staff access for a flat and review attendance.",
  ],
  [
    MessageCircle,
    "Community chat",
    "Discuss plans with neighbours and vote in polls.",
  ],
  [
    CalendarDays,
    "Meetings & events",
    "Check the agenda and let organisers know if you’ll attend.",
  ],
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
  "Maintenance bills": [
    "Check dues and find receipts for recorded payments.",
    "Admins record payments after collection. Online checkout is currently off.",
  ],
  "Society accounts": [
    "Compare income, spending and monthly budgets.",
    "Members can see category totals. Only admins can open the detailed ledger.",
  ],
  Amenities: [
    "Reserve the hall, gym or terrace and check free times.",
    "Choose an available time within the next 90 days. Cancel before the booking starts.",
  ],
  "Visitors & gate": [
    "Approve guests and share a single-use visitor pass.",
    "Guards can verify a pass and record arrival, departure or a parcel.",
  ],
  "Parking & vehicles": [
    "Register vehicles and find your allotted space.",
    "Use check-in and checkout to keep the parking list current.",
  ],
  "SOS & safety": [
    "Request help from society responders and track their reply.",
    "Delivery is not guaranteed. Call 112 in India for emergency services.",
  ],
  "Complaints & requests": [
    "Report a repair with a photo and follow the response.",
    "Only the reporter, society admins and assigned committee member can open a request.",
  ],
  "Domestic staff": [
    "Request staff access for a flat and review attendance.",
    "Guards can record arrivals and departures for approved assignments.",
  ],
  "Community chat": [
    "Discuss plans with neighbours and vote in polls.",
    "Use the community board for announcements and chat for discussion.",
  ],
  "Meetings & events": [
    "Check the agenda and let organisers know if you’ll attend.",
    "Update your response before the event starts. Organisers can see response totals.",
  ],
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
export function Home() {
  useLanguage();
  const base = workspaceUrl();
  const [group, filter] = useState(0);
  const categories = [
    [
      "Essentials",
      "Redevelopment",
      "Announcements",
      "Visitors & gate",
      "Maintenance bills",
      "Complaints & requests",
      "Amenities",
    ],
    [
      "Community",
      "Announcements",
      "Community chat",
      "Meetings & events",
      "Members & tenants",
      "Wings & flats",
      "Society location",
    ],
    [
      "Daily services",
      "Visitors & gate",
      "Parking & vehicles",
      "Domestic staff",
      "Amenities",
      "Complaints & requests",
      "SOS & safety",
      "Electricity updates",
      "Water supply",
    ],
    [
      "Finance & records",
      "Redevelopment",
      "Document vault",
      "Activity history",
      "Maintenance bills",
      "Society accounts",
    ],
  ];
  const [path, show] = useState(0);
  const paths = [
    [
      "Register a society",
      "Verify your email and set a password. Sign in, submit your society name and address, then wait for approval before adding flats.",
    ],
    [
      "Join as a resident",
      "Open your invitation and set a password. Sign in with the invited address to open your assigned society. Existing members can log in directly.",
    ],
    [
      "Guard access",
      "Use a dedicated email to sign up. Sign in and select Activate guard account. Enter the code your admin shared within 24 hours.",
    ],
  ];
  const [active, select] = useState<Service | null>(null);
  return (
    <div className="welcome">
      <header>
        <Brand />
        <Language />
        <nav aria-label={tr("Main navigation")}>
          <a href="#services">{tr("Services")}</a>
          <a className="startNav" href="#start">
            {tr("Getting started")}
          </a>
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
              {tr("One home for")}
              <br />
              <em>{tr("your society.")}</em>
            </h1>
            <p>
              {tr(
                "Manage everyday requests, check where society funds go and follow each redevelopment decision.",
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
          <Neighbourhood />
        </section>
        <div className="catalogHead">
          <h2 id="services">{tr("Services for your society")}</h2>
          <div className="filters" role="group" aria-label={tr("Services")}>
            {categories.map(([label], i) => (
              <button
                key={label}
                aria-pressed={group === i}
                onClick={() => filter(i)}
              >
                {tr(label)}
              </button>
            ))}
          </div>
        </div>
        <section
          className="catalog grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          aria-labelledby="services"
        >
          {categories[group]
            .slice(1)
            .map((title) => services.find((s) => s[1] === title)!)
            .map((service) => {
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
        <section id="start" className="startGuide">
          <div>
            <small>SocietyShield</small>
            <h2>{tr("Getting started")}</h2>
            <div className="filters">
              {paths.map(([title], i) => (
                <button
                  key={title}
                  onClick={() => show(i)}
                  aria-pressed={path === i}
                >
                  {tr(title)}
                </button>
              ))}
            </div>
          </div>
          <div>
            <h3>{tr(paths[path][0])}</h3>
            <p>{tr(paths[path][1])}</p>
            <a
              className="cta"
              href={base + (path === 1 ? "?login=1" : "?join=1")}
            >
              {tr(path === 1 ? "Log in" : "Create account")}{" "}
              <ArrowRight size={18} />
            </a>
          </div>
        </section>
      </main>
      <Footer />
      {active && <ServiceDialog service={active} close={() => select(null)} />}
    </div>
  );
}
