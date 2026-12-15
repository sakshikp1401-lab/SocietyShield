import Project from "./Project";
import { Members, Inbox } from "./Members";
import { PublicStatus } from "./Board";
import { useState, useEffect, type FormEvent } from "react";
import { createClient } from "@supabase/supabase-js";
import { ShieldCheck, Building2, ArrowRight, Clock3 } from "lucide-react";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const db = url && key ? createClient(url, key) : null;
type Society = {
  society_id: string;
  role: string;
  societies: { name: string };
};
type Block = { id: string; name: string; flats: { number: string }[] };

export default function App() {
  const [user, setUser] = useState("");
  const [demo, setDemo] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    const auth = db?.auth.onAuthStateChange((_, s) => {
      setUser(s?.user.id ?? "");
      setMsg("");
      setDemo(false);
    });
    return () => auth?.data.subscription.unsubscribe();
  }, []);
  const token = new URLSearchParams(location.search).get("status");
  if (token) return <PublicStatus db={db} token={token} />;
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!db) return;
    setMsg("Sending…");
    try {
      const { error } = await db.auth.signInWithOtp({
        email: String(new FormData(e.currentTarget).get("email")).trim(),
        options: { emailRedirectTo: location.origin },
      });
      setMsg(
        error?.message ?? "Open the sign-in link in your email on this device.",
      );
    } catch {
      setMsg("Connection failed. Try again.");
    }
  }
  return (
    <>
      <header>
        <strong>
          <ShieldCheck size={30} /> SocietyShield
        </strong>
        {user ? (
          <button onClick={() => db?.auth.signOut()}>Sign out</button>
        ) : demo ? (
          <button onClick={() => setDemo(false)}>Exit preview</button>
        ) : (
          <span>Maharashtra · India</span>
        )}
      </header>
      <main>
        {user ? (
          <Workspace key={user} user={user} />
        ) : demo ? (
          <Preview />
        ) : (
          <div className="grid gap-10 lg:grid-cols-[1.35fr_1fr] items-center">
            <section>
              <small>REDEVELOPMENT WORKSPACE</small>
              <h1>
                Follow every decision.
                <br />
                <em>See the evidence.</em>
              </h1>
              <p>
                A shared record of your housing society’s redevelopment, from
                the first proposal to possession.
              </p>
              <button className="link" onClick={() => setDemo(true)}>
                Explore a sample society <ArrowRight size={18} />
              </button>
            </section>
            <article>
              <Building2 />
              <h2>Member access</h2>
              {db ? (
                <form onSubmit={login}>
                  <label>
                    Email address
                    <input
                      type="email"
                      name="email"
                      placeholder="you@example.com"
                      required
                    />
                  </label>
                  <button>
                    Send sign-in link <ArrowRight size={18} />
                  </button>
                  <p role="status">{msg}</p>
                </form>
              ) : (
                <>
                  <p>
                    Sign-in needs a Supabase connection. You can still explore
                    the fictional workspace.
                  </p>
                  <button onClick={() => setDemo(true)}>
                    Open preview <ArrowRight size={18} />
                  </button>
                </>
              )}
            </article>
          </div>
        )}
      </main>
    </>
  );
}
function Preview() {
  return (
    <section>
      <small>FICTIONAL PREVIEW · READ ONLY</small>
      <h1>Sahyadri Gardens CHS</h1>
      <Project />
    </section>
  );
}
function Workspace({ user }: { user: string }) {
  const [list, setList] = useState<Society[]>([]);
  const [sid, select] = useState("");
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [msg, status] = useState("");
  const [version, refresh] = useState(0);
  const current = list.find((s) => s.society_id === sid);
  useEffect(() => {
    let alive = true;
    async function load() {
      if (!db) return;
      const result = await db
        .from("memberships")
        .select("society_id,role,societies(name)")
        .eq("user_id", user)
        .returns<Society[]>();
      if (!alive) return;
      if (result.error) {
        status(result.error.message);
        return;
      }
      setList(result.data);
      if (!sid) {
        select(result.data[0]?.society_id ?? "");
        return;
      }
      const r = await db
        .from("buildings")
        .select("id,name,flats(number)")
        .eq("society_id", sid)
        .order("name");
      if (alive) {
        setBlocks(r.data ?? []);
        if (r.error) status(r.error.message);
      }
    }
    void load();
    return () => {
      alive = false;
    };
  }, [sid, user, version]);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!db) return;
    const form = e.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    const response =
      form.id === "societies"
        ? await db.rpc("create_society", fields)
        : await db.from(form.id).insert({ ...fields, society_id: sid });
    if (response.error) {
      status(response.error.message);
      return;
    }
    if (form.id === "societies") {
      setBlocks([]);
      select(response.data);
    }
    form.reset();
    status("Saved");
    refresh((v) => v + 1);
  }
  return (
    <section>
      <small>SOCIETY WORKSPACE</small>
      {db && (
        <Inbox
          db={db}
          join={(id) => {
            setBlocks([]);
            select(id);
            refresh((v) => v + 1);
          }}
        />
      )}
      <h2>{current?.societies.name ?? "Join or create a society"}</h2>
      <details>
        <summary>My account ID for joining a society</summary>
        {user}
      </details>
      {list.length > 0 && (
        <select
          aria-label="Society"
          value={sid}
          onChange={(e) => {
            setBlocks([]);
            status("");
            select(e.target.value);
          }}
        >
          {list.map((s) => (
            <option key={s.society_id} value={s.society_id}>
              {s.societies.name} · {s.role}
            </option>
          ))}
        </select>
      )}
      <p role="status">{msg}</p>
      {db && current?.role === "admin" && (
        <Members
          key={sid}
          db={db}
          sid={sid}
          name={current.societies.name}
          blocks={blocks}
        />
      )}
      {current && db && (
        <Project key={sid} db={db} sid={sid} role={current.role} />
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <article>
          <h2>Buildings and flats</h2>
          {blocks.map((b) => (
            <p key={b.id}>
              <b>{b.name}</b> ·{" "}
              {b.flats.map((f) => f.number).join(", ") || "No flats yet"}
            </p>
          ))}
          {current?.role === "admin" && (
            <>
              <form id="buildings" onSubmit={save}>
                <input
                  aria-label="Building"
                  name="name"
                  required
                  maxLength={80}
                  placeholder="Building or wing"
                />
                <button>Add building</button>
              </form>
              {blocks.length > 0 && (
                <form id="flats" onSubmit={save}>
                  <select name="building_id" aria-label="Building for flat">
                    {blocks.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                  <input
                    name="number"
                    aria-label="Flat"
                    placeholder="Flat number"
                    required
                    maxLength={20}
                  />
                  <button>Add flat</button>
                </form>
              )}
            </>
          )}
        </article>
        <article>
          {current?.role === "admin" && (
            <details>
              <summary>Add by existing account ID</summary>
              <form id="memberships" onSubmit={save}>
                <input
                  name="user_id"
                  required
                  placeholder="Existing account ID"
                  aria-label="Existing account ID"
                />
                <select name="role" aria-label="Role">
                  <option value="member">Member</option>
                  <option value="committee">Committee</option>
                </select>
                <button>Grant access by ID</button>
              </form>
            </details>
          )}
          <form id="societies" onSubmit={save}>
            <h2>New society</h2>
            <input
              name="title"
              required
              minLength={2}
              maxLength={120}
              placeholder="Society name"
              aria-label="Society name"
            />
            <button>Create workspace</button>
          </form>
        </article>
      </div>
    </section>
  );
}
