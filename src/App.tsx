import { ResidentServices } from "./ResidentServices";
import { Amenities } from "./Amenities";
import { GuardClaim } from "./GateTools";
import { Accounts } from "./Accounts";
import { Operations, isOperation } from "./Operations";
import { Parking } from "./Parking";
import { Complaints } from "./Complaints";
import { Family } from "./Family";
import { Platform, PendingRegistration } from "./Platform";
import { AgreementFiles } from "./AgreementFiles";
import { Alerts, disconnectAlerts } from "./Alerts";
import { Chat } from "./Chat";
import { Agreements } from "./Agreements";
import "./community.css";
import { Directory } from "./Directory";
import { InstallApp } from "./InstallApp";
import { Brand, Footer } from "./Brand";
import {
  WorkspaceNav,
  Overview,
  SocietyMap,
  QuickLinks,
  usePage,
} from "./WorkspaceNav";
import { Services } from "./Services";
import { Register } from "./Places";
import { Home } from "./Home";
import { Entry } from "./Entry";
import { AuthPanel } from "./AuthPanel";
import { Wings } from "./Wings";
import { tr, hindi, Language, useLanguage } from "./language";
import Project from "./Project";
import { Members, Inbox } from "./Members";
import { PublicStatus } from "./Board";
import { useContext, useState, useEffect, type FormEvent } from "react";
import { createClient } from "@supabase/supabase-js";
import { Building2, ArrowRight, Clock3 } from "lucide-react";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const recovering =
  new URLSearchParams(location.hash.slice(1)).get("type") === "recovery";
const db =
  url && key
    ? createClient(url, key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null;
type Society = {
  society_id: string;
  role: string;
  societies: {
    name: string;
    address: string | null;
    map_embed: string | null;
    redevelopment: boolean;
    sensor_water: boolean;
    amenities_enabled: boolean;
    helpers_enabled: boolean;
    safety_enabled: boolean;
    accounts_enabled: boolean;
    gate_enabled: boolean;
    billing_enabled: boolean;
    events_enabled: boolean;
    outages_enabled: boolean;
    parking_enabled: boolean;
    complaints_enabled: boolean;
    chat_enabled: boolean;
    notices_enabled: boolean;
    documents_enabled: boolean;
  };
};
type Block = { id: string; name: string; flats: { number: string }[] };

export default function App() {
  if (
    location.pathname === "/SocietyShield/index.html" ||
    location.pathname === "/SocietyShield/" ||
    location.search === "?home"
  )
    return <Home />;
  return <Application />;
}
function Application() {
  const [user, setUser] = useState("");
  const [verified, setVerified] = useState("");
  const [setupEmail, setSetupEmail] = useState("");
  const joining = new URLSearchParams(location.search).has("join");
  const [trySetup, showSetup] = useState(false);
  const [demo, setDemo] = useState(false);
  const [ready, setReady] = useState(!db);
  const lang = useLanguage();
  const [change, setChange] = useState(false);
  const [reset, setReset] = useState(recovering);
  const [exitFailed, setExitFailed] = useState(false);
  async function finishRecovery() {
    if (!db) return;
    setSetupEmail(verified);
    try {
      const { error } = await db.auth.signOut({ scope: "local" });
      if (error) setExitFailed(true);
    } catch {
      setExitFailed(true);
    }
  }
  const changeLabel =
    lang === "hi"
      ? "पासवर्ड सेट करें"
      : lang === "mr"
        ? "पासवर्ड सेट करा"
        : tr("Set password");
  useEffect(() => {
    const auth = db?.auth.onAuthStateChange((event, s) => {
      setUser(s?.user.id ?? "");
      setReady(true);
      if (!s) {
        setChange(false);
        setReset(false);
        setExitFailed(false);
      }
      if (event === "PASSWORD_RECOVERY") setReset(true);
      if (s) {
        setVerified(s.user.email ?? "");
        setSetupEmail("");
        setDemo(false);
      } else setVerified("");
    });
    return () => auth?.data.subscription.unsubscribe();
  }, []);
  const token = new URLSearchParams(location.search).get("status");
  if (token)
    return (
      <>
        <Language />
        <PublicStatus db={db} token={token} />
      </>
    );
  const route = new URLSearchParams(location.search);
  if (
    !user &&
    !setupEmail &&
    !demo &&
    !joining &&
    !route.has("login") &&
    !route.has("invite") &&
    !route.has("platform") &&
    !route.has("page")
  ) {
    if (!ready)
      return <main role="status">{tr("Opening SocietyShield…")}</main>;
    return <Home />;
  }
  return (
    <>
      <header>
        <Brand signedIn={Boolean(user)} />
        {!demo && !user && <Language />}
        {user ? (
          <>
            <div className="accountActions">
              <InstallApp />
              <button
                onClick={async () => {
                  if (db) {
                    await disconnectAlerts(db).catch(() => {});
                    await db.auth.signOut();
                  }
                }}
              >
                {tr("Sign out")}
              </button>
            </div>
          </>
        ) : demo ? (
          <button onClick={() => setDemo(false)}>{tr("Exit preview")}</button>
        ) : (
          <a className="text-sm font-semibold" href={import.meta.env.BASE_URL}>
            {tr("Home")}
          </a>
        )}
      </header>
      <main>
        {user ? (
          (change || reset) && db ? (
            <article>
              <h2>{changeLabel}</h2>
              {exitFailed ? (
                <div role="alert">
                  <p>{tr("Password saved. Sign out to continue.")}</p>
                  <button onClick={finishRecovery}>{tr("Try again")}</button>
                </div>
              ) : (
                <AuthPanel client={db} done={reset ? finishRecovery : () => setChange(false)} />
              )}
              {!reset && (
                <button onClick={() => setChange(false)}>{tr("Cancel")}</button>
              )}
            </article>
          ) : (
            db && (
              <Entry
                key={user}
                client={db}
                onPasswordSaved={() => setSetupEmail(verified)}
              >
                {(sid) => (
                  <Platform db={db!}>
                    <Workspace
                      user={user}
                      initial={sid}
                      email={verified}
                      changePassword={() => setChange(true)}
                    />
                  </Platform>
                )}
              </Entry>
            )
          )
        ) : demo ? (
          <Preview />
        ) : (
          <>
            <div className="accessLayout grid gap-10 lg:grid-cols-[1.35fr_1fr] items-center">
              <section>
                <small>
                  {joining ? tr("JOIN SOCIETYSHIELD") : tr("MEMBER LOGIN")}
                </small>
                <h1>
                  {joining ? tr("Start with your email.") : tr("Welcome back")}
                  <br />
                  <em>
                    {joining
                      ? tr("Set your password next.")
                      : tr("to SocietyShield.")}
                  </em>
                </h1>
                <p>
                  {joining
                    ? tr(
                        "Open your verification email, set a password, then sign in to register or join your society.",
                      )
                    : hindi()
                      ? "पहले प्रस्ताव से कब्ज़े तक अपनी सोसायटी के पुनर्विकास की जानकारी एक जगह देखें।"
                      : tr(
                          "Sign in to see announcements, society documents, utility alerts and redevelopment updates.",
                        )}
                </p>
                <button className="link" onClick={() => setDemo(true)}>
                  {tr("Explore a sample society")} <ArrowRight size={18} />
                </button>
                <button
                  aria-expanded={trySetup}
                  onClick={() => showSetup(!trySetup)}
                >
                  {hindi()
                    ? "विंग और फ्लैट बनाकर देखें"
                    : tr("Try wing & flat setup")}
                </button>
              </section>
              <article>
                <Building2 />
                <h2>{tr("Member access")}</h2>
                {db ? (
                  ready ? (
                    <AuthPanel client={db} setupEmail={setupEmail} />
                  ) : (
                    <p role="status">…</p>
                  )
                ) : (
                  <>
                    <p>
                      {tr(
                        "Sign-in needs a Supabase connection. You can still explore the fictional workspace.",
                      )}
                    </p>
                    <button onClick={() => setDemo(true)}>
                      {tr("Open preview")} <ArrowRight size={18} />
                    </button>
                  </>
                )}
              </article>
            </div>
            {trySetup && <Wings existing={[]} />}
          </>
        )}
      </main>
      <Footer />
    </>
  );
}
function Preview() {
  return (
    <section>
      <small>{tr("FICTIONAL PREVIEW · READ ONLY")}</small>
      <h1>Sahyadri Gardens CHS</h1>
      <Project />
    </section>
  );
}
function Workspace({
  user,
  initial,
  email,
  changePassword,
}: {
  user: string;
  initial: string;
  email: string;
  changePassword: () => void;
}) {
  const pending = useContext(PendingRegistration);
  const { page: requested, go } = usePage();
  const [choice, choose] = useState<"register" | "join" | null>(null);
  const [loaded, mark] = useState(false);
  const [list, setList] = useState<Society[]>([]);
  const [sid, select] = useState(initial);
  const [duty, guard] = useState<{ sid: string; name: string } | null>();
  useEffect(() => {
    if (!db) return;
    let active = true;
    void db.rpc("guard_desk", { op: "access" }).then(({ data }) => {
      if (active) guard(data ?? null);
    });
    return () => {
      active = false;
    };
  }, [user]);
  // Earlier Android clients route unknown notification types to announcements.
  useEffect(() => {
    const url = new URL(location.href),
      id = url.searchParams.get("notice");
    if (
      !db ||
      !sid ||
      requested !== "announcements" ||
      url.searchParams.get("sid") !== sid ||
      !id ||
      !/^[a-f0-9-]{36}$/i.test(id)
    )
      return;
    let active = true;
    void Promise.all(
      [
        "complaint_desk",
        "parking_desk",
        "society_ops",
        "resident_services",
      ].map((fn) => db!.rpc(fn, { sid, op: "locate", details: { id } })),
    ).then(([complaint, parking, ops, service]) => {
      const data = complaint.data || parking.data || ops.data || service.data;
      if (active && data && location.href === url.href) {
        url.searchParams.set(
          "page",
          service.data === "safety" || service.data === "helpers"
            ? service.data
            : isOperation(ops.data)
              ? ops.data
              : parking.data
                ? "parking"
                : "complaints",
        );
        url.hash = "";
        location.replace(url.href);
      }
    });
    return () => {
      active = false;
    };
  }, [sid, requested, db]);
  const [identity, identify] = useState<{
    sid: string;
    members?: Record<string, string>;
    admins?: { name: string; office: string; flat: string }[];
    authors?: Record<string, string>;
    name?: string;
  }>();
  const directory = identity?.sid === sid ? identity : undefined;
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [myFlat, setMyFlat] = useState("");
  const [msg, status] = useState("");
  const [version, refresh] = useState(0);
  const current = list.find((s) => s.society_id === sid);
  useEffect(() => {
    let alive = true;
    async function load() {
      if (!db) return;
      const result = await db
        .from("memberships")
        .select(
          "society_id,role,societies(name,address,redevelopment,sensor_water,map_embed,amenities_enabled,helpers_enabled,safety_enabled,accounts_enabled,gate_enabled,billing_enabled,events_enabled,outages_enabled,parking_enabled,complaints_enabled,chat_enabled,notices_enabled,documents_enabled)",
        )
        .eq("user_id", user)
        .returns<Society[]>();
      if (!alive) return;
      if (result.error) {
        status("Unable to open workspace");
        return;
      }
      setList(result.data);
      mark(true);
      if (!sid || !result.data.some((row) => row.society_id === sid)) {
        setBlocks([]);
        setMyFlat("");
        identify(undefined);
        const last =
          new URLSearchParams(location.search).get("sid") ||
          sessionStorage.getItem("society:" + user);
        select(
          result.data.find((s) => s.society_id === last)?.society_id ??
            result.data[0]?.society_id ??
            "",
        );
        return;
      }
      const directoryResult = await db.rpc("society_identity", { sid });
      if (!alive) return;
      if (directoryResult.error) status(directoryResult.error.message);
      else identify({ ...directoryResult.data, sid });
      sessionStorage.setItem("society:" + user, sid);
      const r = await db
        .from("buildings")
        .select("id,name")
        .eq("society_id", sid)
        .order("name");
      const byWing = new Map<string, { number: string }[]>();
      const own = await db
        .from("member_units")
        .select("building_id,flat")
        .eq("society_id", sid)
        .eq("user_id", user)
        .maybeSingle();
      if (!alive) return;
      const ownWing = r.data?.find((b) => b.id === own.data?.building_id);
      setMyFlat(ownWing ? ownWing.name + " · " + own.data?.flat : "");
      for (let i = 0; !r.error && alive; i += 500) {
        const page = await db
          .from("flats")
          .select("building_id,number")
          .eq("society_id", sid)
          .order("building_id")
          .order("number")
          .range(i, i + 499);
        if (!alive) return;
        if (page.error) {
          status(page.error.message);
          return;
        }
        for (const flat of page.data) {
          const group = byWing.get(flat.building_id) ?? [];
          group.push({ number: flat.number });
          byWing.set(flat.building_id, group);
        }
        if (page.data.length < 500) break;
      }
      if (alive) {
        setBlocks(
          (r.data ?? []).map((b) => ({
            ...b,
            flats: (byWing.get(b.id) ?? []).sort((a, b) =>
              a.number
                .replace(/^G/, "0")
                .localeCompare(b.number.replace(/^G/, "0"), "en", {
                  numeric: true,
                }),
            ),
          })),
        );
        if (r.error) status(r.error.message);
      }
    }
    void load().catch(() => {
      if (alive) status("Unable to open workspace");
    });
    return () => {
      alive = false;
    };
  }, [sid, user, version]);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!db) return;
    const form = e.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    const response = await db
      .from(form.id)
      .insert({ ...fields, society_id: sid });
    if (response.error) {
      status(response.error.message);
      return;
    }
    form.reset();
    status("Saved");
    refresh((v) => v + 1);
  }

  if (!db || !loaded)
    return (
      <article className="mx-auto max-w-lg">
        <p role="status">{tr(msg || "Opening your workspace…")}</p>
        {msg && (
          <button
            onClick={() => {
              status("");
              refresh((v) => v + 1);
            }}
          >
            {tr("Retry")}
          </button>
        )}
      </article>
    );
  if (duty === undefined && !list.length) return <p>{tr("Loading…")}</p>;
  if (duty)
    return (
      <section className="mx-auto max-w-3xl space-y-4">
        <h1>{duty.name}</h1>
        <h2>{tr("Security guard")}</h2>
        <ResidentServices role="guard" kind="safety" db={db} sid={duty.sid} />
        <Operations
          key={duty.sid}
          db={db}
          sid={duty.sid}
          role="guard"
          kind="gate"
        />
        <ResidentServices role="guard" kind="helpers" db={db} sid={duty.sid} />
      </section>
    );
  const connect = (
    <>
      {!list.length && <GuardClaim db={db} />}
      {loaded && (
        <details open>
          <summary>{tr("Choose how to get started")}</summary>
          <div className="startChoices grid md:grid-cols-2 gap-4 my-5">
            <button
              aria-pressed={choice === "register"}
              disabled={pending}
              onClick={() => choose("register")}
            >
              {tr("Register your society")} <ArrowRight />
              <small>
                {tr("Submit a new society for approval as its administrator.")}
              </small>
            </button>
            <button
              aria-pressed={choice === "join"}
              onClick={() => choose("join")}
            >
              {tr("Join a society")} <ArrowRight />
              <small>
                {tr("Use an invitation from your society administrator.")}
              </small>
            </button>
          </div>
          {!pending && choice === "register" && (
            <Register
              save={async (title, location_text, underway) => {
                if (!db) return;
                const { error } = await db.rpc("register_society", {
                  title,
                  location_text,
                  underway,
                });
                if (error) {
                  status(error.message);
                  return;
                }
                setBlocks([]);
                setMyFlat("");
                location.reload();
              }}
            />
          )}
          {choice === "join" && db && (
            <article>
              <h2>{tr("Join a society")}</h2>
              <p>
                {tr(
                  "Use the email your administrator invited. If no invitation appears, ask them to invite you from your flat in the directory.",
                )}
              </p>
              <Inbox
                db={db}
                join={(id) => {
                  setBlocks([]);
                  setMyFlat("");
                  select(id);
                  go("home");
                  choose(null);
                  refresh((v) => v + 1);
                }}
              />
            </article>
          )}
        </details>
      )}
    </>
  );
  if (!current)
    return (
      <section>
        {!list.length ? connect : tr("Opening society…")}
        <p role="status">{tr(msg)}</p>
      </section>
    );
  const society = current.societies,
    admin = current.role === "admin",
    disabled = [
      society.amenities_enabled === false ? "amenities" : "",
      society.helpers_enabled === false ? "helpers" : "",
      society.safety_enabled === false ? "safety" : "",
      society.accounts_enabled === false ? "accounts" : "",
      society.gate_enabled === false ? "gate" : "",
      society.billing_enabled === false ? "billing" : "",
      society.events_enabled === false ? "events" : "",
      society.outages_enabled === false ? "outages" : "",
      society.parking_enabled === false ? "parking" : "",
      society.complaints_enabled === false ? "complaints" : "",
      society.chat_enabled === false ? "chat" : "",
      society.notices_enabled === false ? "announcements" : "",
      society.documents_enabled === false ? "documents" : "",
    ],
    page = disabled.includes(requested)
      ? "home"
      : requested === "members" && !admin
        ? "society"
        : requested;
  return (
    <WorkspaceNav
      disabled={disabled}
      page={page}
      go={go}
      name={society.name}
      role={current.role}
      flat={myFlat}
      admin={admin}
      alerts={<Alerts key={sid} db={db} sid={sid} />}
      selector={
        <>
          {list.length > 1 && (
            <select
              aria-label={tr("Society")}
              value={sid}
              onChange={(e) => {
                setBlocks([]);
                status("");
                select(e.target.value);
                go("home");
                setMyFlat("");
              }}
            >
              {list.map((s) => (
                <option key={s.society_id} value={s.society_id}>
                  {s.societies.name} · {tr(s.role)}
                </option>
              ))}
            </select>
          )}
        </>
      }
    >
      {msg && <p role="status">{tr(msg)}</p>}

      {page === "home" && (
        <Overview
          notices={society.notices_enabled}
          name={society.name}
          flat={myFlat}
          go={go}
          admin={admin}
          count={blocks.reduce((sum, b) => sum + b.flats.length, 0)}
          wings={blocks.length}
        />
      )}
      {admin && page === "home" && directory && (
        <SetupGuide
          named={!!directory.name}
          flats={blocks.some((b) => b.flats.length > 0)}
          assigned={!!myFlat}
          joined={Object.keys(directory.members ?? {}).some(
            (id) => id !== user,
          )}
          go={go}
        />
      )}
      {page === "society" && (
        <article>
          <h2>{tr("Society administrators")}</h2>
          {directory?.admins?.map((a, i) => (
            <p key={i}>
              <b>{a.name || tr("Name pending")}</b> {tr("· Admin ·")}{" "}
              {(a.office && tr(a.office)) || tr("No committee position listed")}{" "}
              · {a.flat || tr("Flat unassigned")}
            </p>
          ))}
        </article>
      )}
      {admin &&
        page === "members" &&
        directory &&
        (!directory.name || !myFlat) && (
          <article>
            <h2>{tr("Complete your administrator profile")}</h2>
            <p>
              {tr(
                "Save your name and committee position. Once flats are created, select your own flat.",
              )}
            </p>
            <button onClick={() => go("profile")}>
              {tr("Edit my profile")}
            </button>
          </article>
        )}
      {page === "society" && (
        <SocietyMap
          db={db}
          key={sid}
          sid={sid}
          name={society.name}
          address={society.address}
          embed={society.map_embed}
          admin={admin}
          reload={() => refresh((n) => n + 1)}
        />
      )}
      {(page === "profile" || (page === "members" && admin)) && (
        <Family
          db={db}
          sid={sid}
          flat={myFlat}
          key={"family" + sid + page + version}
          review={page === "members"}
        />
      )}
      {page === "members" && current?.role === "admin" && (
        <Members
          names={directory?.members}
          reload={() => refresh((v) => v + 1)}
          key={sid}
          db={db}
          sid={sid}
          name={current.societies.name}
          blocks={blocks}
        />
      )}

      {(page !== "home" || society.notices_enabled !== false) &&
        (["home", "announcements", "utilities", "profile"].includes(page) ||
          (page === "redevelopment" && !society.redevelopment)) && (
          <Services
            identity={directory}
            key={sid + page}
            page={page}
            blocks={blocks}
            reload={() => refresh((v) => v + 1)}
            email={email}
            changePassword={changePassword}
            role={current.role}
            sid={sid}
            user={user}
            db={db}
            flat={myFlat}
            admin={admin}
            active={society.redevelopment}
            water={society.sensor_water}
          />
        )}
      {(page === "profile" || page === "members") && (
        <AgreementFiles db={db} sid={sid} key={"file" + sid + version} />
      )}
      {page === "amenities" && (
        <Amenities admin={admin} sid={sid} db={db} key={sid} />
      )}
      {page === "helpers" && (
        <ResidentServices
          role={current.role}
          kind="helpers"
          sid={sid}
          db={db}
          key={sid}
        />
      )}
      {page === "safety" && (
        <ResidentServices
          role={current.role}
          kind="safety"
          sid={sid}
          db={db}
          key={sid}
        />
      )}
      {page === "accounts" && (
        <Accounts
          name={society.name}
          sid={sid}
          db={db}
          admin={admin}
          key={sid}
        />
      )}
      {isOperation(page) && (
        <Operations
          db={db}
          sid={sid}
          role={current.role}
          kind={page}
          key={sid + page}
        />
      )}
      {page === "parking" && (
        <Parking db={db} sid={sid} role={current.role} key={sid} />
      )}
      {page === "complaints" && (
        <Complaints db={db} sid={sid} role={current.role} key={sid} />
      )}
      {page === "chat" && <Chat db={db} sid={sid} key={sid} />}
      {(page === "profile" || page === "members") && (
        <Agreements db={db} sid={sid} key={sid + version} />
      )}
      {page === "home" && (
        <QuickLinks
          disabled={disabled}
          active={society.redevelopment}
          go={go}
        />
      )}
      {(page === "documents" ||
        (page === "redevelopment" && society.redevelopment)) && (
        <Project
          workspace
          basic={page === "documents"}
          key={sid + page}
          db={db}
          sid={sid}
          role={current.role}
        />
      )}
      {(page === "society" || page === "members") && (
        <details open={page === "society"}>
          <summary>{tr("Buildings and flats")}</summary>
          <article>
            <Directory db={db} key={sid} sid={sid} blocks={blocks} />
            {current?.role === "admin" && (
              <>
                <form id="buildings" onSubmit={save}>
                  <input
                    aria-label={tr("Building")}
                    name="name"
                    required
                    maxLength={80}
                    placeholder={tr("Building or wing")}
                  />
                  <button>{tr("Add building")}</button>
                </form>
                {blocks.length > 0 && (
                  <form id="flats" onSubmit={save}>
                    <select
                      name="building_id"
                      aria-label={tr("Building for flat")}
                    >
                      {blocks.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                    <input
                      name="number"
                      aria-label={tr("Flat")}
                      placeholder={tr("Flat number")}
                      required
                      maxLength={20}
                    />
                    <button>{tr("Add flat")}</button>
                  </form>
                )}
              </>
            )}
          </article>
        </details>
      )}
    </WorkspaceNav>
  );
}

export function SetupGuide({
  named,
  flats,
  assigned,
  joined,
  go,
}: {
  named: boolean;
  flats: boolean;
  assigned: boolean;
  joined: boolean;
  go: (page: "members" | "profile") => void;
}) {
  const steps = [
    ["Save your name", named, "profile"],
    ["Create wings and flats", flats, "members"],
    ["Assign your flat", assigned, "profile"],
    ["Invite your first resident", joined, "members"],
  ] as const;
  const complete = steps.filter((s) => s[1]).length;
  if (complete === steps.length) return null;
  return (
    <article className="setupGuide">
      <h2>
        {tr("Society setup")} · {complete}/4
      </h2>
      <progress value={complete} max={4} aria-label={tr("Society setup")} />
      <div>
        {steps.map(([label, done, target]) => (
          <button key={label} disabled={done} onClick={() => go(target)}>
            {done ? "✓ " : ""}
            {tr(label)}
            {!done ? " →" : ""}
          </button>
        ))}
      </div>
      {!joined && <p>{tr("The last step completes when a resident joins.")}</p>}
    </article>
  );
}
