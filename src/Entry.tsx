import { AgreementFiles } from "./AgreementFiles";
import { tr } from "./language";
import { useEffect, useState, type ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AuthPanel } from "./AuthPanel";
import { useLanguage } from "./language";

export function Entry({
  client,
  children,
  onPasswordSaved,
}: {
  client: SupabaseClient;
  onPasswordSaved?: () => void;
  children: (sid: string) => ReactNode;
}) {
  const [attempt, retry] = useState(0);
  const [state, set] = useState<"checking" | "password" | "error" | "ready">(
    "checking",
  );
  const [agreement, show] = useState("");
  const [sid, select] = useState("");
  const lang = useLanguage();
  function check() {
    set("checking");
    retry((n) => n + 1);
  }
  useEffect(() => {
    let active = true;
    const url = new URL(location.href);
    const id = url.searchParams.get("invite");
    async function enter() {
      try {
        const { data, error } = await client.rpc("enter_workspace", {
          invitation_id:
            id && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)
              ? id
              : null,
        });
        if (!active) return;
        if (error) {
          set("error");
          return;
        }
        show(data?.agreement ?? "");
        if (data?.password) {
          set("password");
          return;
        }
        if (id && data?.society) {
          url.searchParams.delete("invite");
          history.replaceState(null, "", url.pathname + url.search);
        }
        select(data?.society ?? "");
        set("ready");
      } catch {
        if (active) set("error");
      }
    }
    void enter();
    return () => {
      active = false;
    };
  }, [attempt, client]);
  if (state === "password")
    return (
      <article>
        <h2>
          {lang === "hi"
            ? "पहले अपना पासवर्ड सेट करें"
            : lang === "mr"
              ? "आधी तुमचा पासवर्ड सेट करा"
              : tr("Set your password to join")}
        </h2>
        <p>
          {tr(
            "After saving, sign in with your email and new password. Already have a password? Sign out here and sign in with it.",
          )}
        </p>
        <AuthPanel
          client={client}
          done={async () => {
            onPasswordSaved?.();
            const result = await client.auth.signOut({ scope: "local" });
            if (result.error) set("error");
          }}
        />
      </article>
    );
  if (state === "error")
    return (
      <article>
        <p role="alert">{tr("Unable to check your invitations.")}</p>
        <button onClick={check}>{tr("Try again")}</button>
      </article>
    );
  if (state === "checking") return <p role="status">…</p>;
  if (agreement)
    return (
      <>
        <AgreementFiles db={client} invite={agreement} resume={check} />
        <button className="link" onClick={() => show("")}>
          {tr("Home")}
        </button>
      </>
    );
  return children(sid);
}
