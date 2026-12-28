import { Neighbourhood } from "./Neighbourhood";
import { tr } from "./language";
import { useEffect, useState, type ReactNode } from "react";
import {
  Home,
  Siren,
  Users,
  Building2,
  FolderOpen,
  Megaphone,
  CalendarDays,
  Wallet,
  CalendarCheck,
  ContactRound,
  Receipt,
  DoorOpen,
  PlugZap,
  Car,
  ClipboardList,
  MessageCircle,
  HardHat,
  UserCircle,
  Zap,
  ChevronRight,
  MapPin,
  ArrowUpRight,
  Menu,
  X,
} from "lucide-react";
import { Language, useLanguage } from "./language";
import type { SupabaseClient } from "@supabase/supabase-js";
import "./workspace.css";
const pages = [
  ["home", "Home", "होम", "मुख्यपृष्ठ", Home],
  ["announcements", "Announcements", "घोषणाएँ", "सूचना", Megaphone],
  ["gate", "Visitors & gate", "आगंतुक और प्रवेश", "पाहुणे व प्रवेश", DoorOpen],
  [
    "accounts",
    "Society accounts",
    "सोसायटी के खाते",
    "सोसायटीचे हिशेब",
    Wallet,
  ],
  ["amenities", "Amenities", "सुविधाएँ", "सुविधा", CalendarCheck],
  [
    "helpers",
    "Domestic staff",
    "घरेलू कर्मचारी",
    "घरकाम कर्मचारी",
    ContactRound,
  ],
  ["safety", "SOS & safety", "SOS और सुरक्षा", "SOS व सुरक्षा", Siren],
  ["billing", "Maintenance bills", "रखरखाव बिल", "देखभाल बिले", Receipt],
  [
    "events",
    "Meetings & events",
    "बैठकें और कार्यक्रम",
    "सभा व कार्यक्रम",
    CalendarDays,
  ],
  ["outages", "Power outages", "बिजली कटौती", "वीज खंडित", PlugZap],
  ["parking", "Parking & vehicles", "पार्किंग और वाहन", "वाहनतळ व वाहने", Car],
  [
    "complaints",
    "Complaints & requests",
    "शिकायतें और अनुरोध",
    "तक्रारी व विनंत्या",
    ClipboardList,
  ],
  ["chat", "Community chat", "सामुदायिक चैट", "समुदाय गप्पा", MessageCircle],
  ["redevelopment", "Redevelopment", "पुनर्विकास", "पुनर्विकास", HardHat],
  ["documents", "Documents", "दस्तावेज़", "कागदपत्रे", FolderOpen],
  ["utilities", "Water & power", "पानी और बिजली", "पाणी व वीज", Zap],
  ["members", "Members & flats", "सदस्य और फ्लैट", "सदस्य व सदनिका", Users],
  ["society", "Society details", "सोसायटी विवरण", "सोसायटी माहिती", Building2],
  ["profile", "My profile", "मेरी प्रोफ़ाइल", "माझे प्रोफाइल", UserCircle],
] as const;
export type Page = (typeof pages)[number][0];
const sections: [string, Page[]][] = [
  ["Community", ["home", "announcements", "chat", "events", "redevelopment"]],
  [
    "Daily services",
    [
      "gate",
      "safety",
      "amenities",
      "parking",
      "helpers",
      "complaints",
      "utilities",
      "outages",
    ],
  ],
  ["Finance & records", ["billing", "accounts", "documents"]],
  ["My society", ["members", "society", "profile"]],
];
export function pageFromUrl(): Page {
  const p = new URLSearchParams(location.search).get("page");
  return pages.find((x) => x[0] === p)?.[0] ?? "home";
}
export function usePage() {
  const [page, set] = useState(pageFromUrl);
  useEffect(() => {
    const back = () => set(pageFromUrl());
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  function go(p: Page) {
    if (page !== p) history.pushState(null, "", "?page=" + p);
    set(p);
    window.scrollTo(0, 0);
  }
  return { page, go };
}
export function WorkspaceNav({
  disabled = [],
  page,
  go,
  admin,
  name,
  alerts,
  children,
  selector,
  flat,
  role,
}: {
  disabled?: string[];
  page: Page;
  go: (p: Page) => void;
  admin: boolean;
  name: string;
  alerts?: ReactNode;
  children: ReactNode;
  selector: ReactNode;
  flat: string;
  role: string;
}) {
  const [open, toggle] = useState(false);
  const lang = useLanguage(),
    ix = lang === "hi" ? 2 : lang === "mr" ? 3 : 1;
  const title = pages.find((p) => p[0] === page)![ix];
  useEffect(() => {
    document.title = title + " · SocietyShield";
    toggle(false);
    return () => {
      document.title = "SocietyShield";
    };
  }, [title]);
  return (
    <div className="shell">
      <aside
        className="rail"
        onKeyDown={(e) => {
          if (e.key === "Escape") toggle(false);
        }}
      >
        <div className="railIdentity">
          <div className="mark">
            <Building2 />
          </div>
          <div>
            <b>{name}</b>
            <div className="capitalize text-sm">
              {tr(role)}
              {flat ? " · " + flat : ""}
            </div>
          </div>
        </div>
        {selector}
        <button
          className="navToggle"
          aria-expanded={open}
          onClick={() => toggle(!open)}
        >
          {open ? <X /> : <Menu />} {ix === 1 ? tr("Menu") : "मेनू"}
        </button>
        <nav aria-label={tr("Workspace")} data-open={open}>
          {sections.map(([title, keys]) => {
            const items = keys
              .map((key) => pages.find((p) => p[0] === key)!)
              .filter(
                ([p]) => !disabled.includes(p) && (p !== "members" || admin),
              );
            return items.length ? (
              <div key={title} className="navSection">
                <strong>{tr(title)}</strong>
                {items.map(([p, en, hi, mr, Icon]) =>
                  disabled.includes(p) || (p === "members" && !admin) ? null : (
                    <a
                      key={p}
                      href={"?page=" + p}
                      aria-current={p === page ? "page" : undefined}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
                          return;
                        e.preventDefault();
                        toggle(false);
                        go(p);
                      }}
                    >
                      <Icon size={19} />
                      {[en, hi, mr][ix - 1]}
                    </a>
                  ),
                )}
              </div>
            ) : null;
          })}
        </nav>
      </aside>
      <div className="quickDock">
        {pages
          .filter(
            ([p]) =>
              ["home", "announcements", "chat", "profile"].includes(p) &&
              !disabled.includes(p),
          )
          .map((item) => {
            const Icon = item[4];
            return (
              <button
                key={item[0]}
                aria-current={page === item[0] ? "page" : undefined}
                onClick={() => {
                  toggle(false);
                  go(item[0]);
                }}
              >
                <Icon size={19} />
                {item[0] === "announcements"
                  ? tr("Updates")
                  : item[0] === "chat"
                    ? tr("Chat")
                    : item[ix]}
              </button>
            );
          })}
        <button
          aria-expanded={open}
          onClick={() => {
            window.scrollTo(0, 0);
            toggle(!open);
            document.querySelector<HTMLButtonElement>(".navToggle")?.focus();
          }}
        >
          <Menu size={19} />
          {tr("Menu")}
        </button>
      </div>
      <div className="desk">
        <div className="pageTop">
          <h1>{title}</h1>
          {!disabled.includes("safety") && page !== "safety" && (
            <button
              style={{
                background: "#a61b35",
                color: "white",
                padding: "6px 12px",
              }}
              onClick={() => go("safety")}
            >
              SOS
            </button>
          )}
          {alerts}
          <Language />
        </div>
        {children}
      </div>
    </div>
  );
}
export function Overview({
  notices = true,
  name,
  flat,
  go,
  admin,
  count,
  wings,
}: {
  name: string;
  flat: string;
  go: (p: Page) => void;
  admin: boolean;
  notices?: boolean;
  count: number;
  wings: number;
}) {
  return (
    <>
      <section className="overview">
        <div>
          <small>{tr("YOUR COMMUNITY")}</small>
          <h2>{name}</h2>
          <div className="communityFacts">
            {flat && (
              <span>
                {tr("My flat ·")} {flat}
              </span>
            )}
            <span>
              {wings} {tr(wings === 1 ? "wing" : "wings")}
            </span>
            <span>
              {count} {tr(count === 1 ? "flat" : "flats")}
            </span>
          </div>
          <button
            onClick={() =>
              go(
                admin && !count
                  ? "members"
                  : notices
                    ? "announcements"
                    : "society",
              )
            }
          >
            {admin && !count
              ? tr("Set up wings & flats")
              : notices
                ? tr("View announcements")
                : tr("Society details")}
            <ChevronRight size={17} />
          </button>
        </div>
        <Neighbourhood />
      </section>
    </>
  );
}
export function QuickLinks({
  disabled = [],
  go,
  active,
}: {
  go: (p: Page) => void;
  disabled?: string[];
  active: boolean;
}) {
  return (
    <>
      <div className="quick">
        {pages
          .filter(
            ([p]) =>
              !disabled.includes(p) &&
              ["documents", "utilities", "redevelopment", "society"].includes(
                p,
              ),
          )
          .map(([p, label, , , Icon]) => (
            <button key={p} onClick={() => go(p)}>
              <Icon />
              <span>
                {tr(label)}
                <small>
                  {p === "redevelopment"
                    ? active
                      ? tr("Timeline & evidence")
                      : tr("Service options")
                    : p === "documents"
                      ? tr("Files & activity")
                      : p === "utilities"
                        ? tr("Supply updates")
                        : tr("Address & directions")}
                </small>
              </span>
              <ArrowUpRight size={17} />
            </button>
          ))}
      </div>
    </>
  );
}
export function parseEmbed(raw: string) {
  const src =
    raw.trim().match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1] ?? raw.trim();
  try {
    const u = new URL(src);
    if (
      u.origin !== "https://www.google.com" ||
      u.pathname !== "/maps/embed" ||
      !u.searchParams.get("pb") ||
      u.username ||
      u.password
    )
      return null;
    return (
      "https://www.google.com/maps/embed?pb=" +
      encodeURIComponent(u.searchParams.get("pb")!)
    );
  } catch {
    return null;
  }
}
export function SocietyMap({
  db,
  sid,
  name,
  address,
  embed,
  admin,
  reload,
}: {
  db: SupabaseClient;
  sid: string;
  name: string;
  address: string | null;
  embed: string | null;
  admin: boolean;
  reload: () => void;
}) {
  const [msg, say] = useState("");
  const q = encodeURIComponent(
    [name, address || "Maharashtra, India"].join(", "),
  );
  const key = import.meta.env.VITE_GOOGLE_MAPS_KEY;
  const src = embed
    ? parseEmbed(embed)
    : key
      ? "https://www.google.com/maps/embed/v1/place?key=" +
        encodeURIComponent(key) +
        "&q=" +
        q
      : null;
  async function save(value: string | null) {
    const r = await db.rpc("set_society_map", { sid, embed: value });
    say(r.error?.message ?? tr("Map updated."));
    if (!r.error) reload();
  }
  return (
    <article>
      <small>
        <MapPin size={18} /> {tr("LOCATION")}
      </small>
      <h2>{name}</h2>
      <p>{address || tr("Address not recorded")}</p>
      {src && (
        <iframe
          src={src}
          title={tr("Society on Google Maps")}
          width="100%"
          height="325"
          className="rounded-xl"
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      )}
      <div className="mapLinks">
        <a
          href={"https://www.google.com/maps/search/?api=1&query=" + q}
          target="_blank"
          rel="noreferrer"
        >
          {tr("Open Google Maps ↗")}
        </a>
        <a
          href={"https://www.google.com/maps/dir/?api=1&destination=" + q}
          target="_blank"
          rel="noreferrer"
        >
          {tr("Get directions ↗")}
        </a>
      </div>
      {admin && (
        <details>
          <summary>
            {embed ? tr("Edit map") : tr("Add a map to this page")}
          </summary>
          <p>
            {tr(
              "In Google Maps, select your society, choose Share → Embed a map → Copy HTML, then paste it below.",
            )}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const val = parseEmbed(
                String(new FormData(e.currentTarget).get("map")),
              );
              if (val) void save(val);
              else say("Paste the Google Maps embed code or embed URL.");
            }}
          >
            <input
              name="map"
              aria-label={tr("Google Maps embed code")}
              required
              maxLength={7500}
            />
            <button>{tr("Save map")}</button>
          </form>
          {embed && (
            <button className="link" onClick={() => save(null)}>
              {tr("Remove map")}
            </button>
          )}
          <p role="status">{tr(msg)}</p>
        </details>
      )}
    </article>
  );
}
