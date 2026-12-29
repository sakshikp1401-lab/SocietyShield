import { useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useLanguage, workspaceUrl, tr } from "./language";

type Mode = "login" | "register" | "reset" | "change";
export function AuthPanel({
  client,
  done,
  setupEmail = "",
}: {
  client: SupabaseClient;
  setupEmail?: string;
  done?: () => void | Promise<void>;
}) {
  const lang = useLanguage();
  const t = (en: string, hi: string, mr: string) =>
    lang === "hi" ? hi : lang === "mr" ? mr : en;
  const labels = {
    login: t("Sign in", "लॉग इन करें", "लॉग इन करा"),
    register: t("Create account", "खाता बनाएँ", "खाते तयार करा"),
    reset: t("Send password link", "पासवर्ड लिंक भेजें", "पासवर्ड लिंक पाठवा"),
    change: t("Save password", "पासवर्ड सहेजें", "पासवर्ड जतन करा"),
  };
  const [mode, setMode] = useState<Mode>(
    done
      ? "change"
      : !setupEmail && new URLSearchParams(location.search).has("join")
        ? "register"
        : "login",
  );
  const [email, setEmail] = useState(setupEmail);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const creating = mode === "change";
  function switchMode(next: Mode) {
    if (next === "login" && setupEmail) setEmail(setupEmail);
    setMode(next);
    setMessage("");
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    return request(event.currentTarget, false);
  }
  async function request(form: HTMLFormElement, resend: boolean) {
    if (busy) return;
    const data = new FormData(form);
    const password = String(data.get("password") ?? "");
    if (
      !resend &&
      creating &&
      (password.length < 8 || password !== data.get("confirm"))
    ) {
      setMessage(
        t(
          "Enter the same password twice, at least 8 characters.",
          "दोनों पासवर्ड समान और कम से कम 8 अक्षर के हों।",
          "दोन्ही पासवर्ड समान आणि किमान ८ अक्षरांचे असावेत.",
        ),
      );
      return;
    }
    const address = (
      mode === "login" && setupEmail ? setupEmail : email
    ).trim();
    if (!address && !done) return;
    setBusy(true);
    setMessage("");
    try {
      const auth = client.auth;
      const options = { emailRedirectTo: workspaceUrl() };
      const { error } = resend
        ? await auth.resend({ type: "signup", email: address, options })
        : mode === "register"
          ? await auth.signInWithOtp({
              email: address,
              options: { ...options, shouldCreateUser: true },
            })
          : mode === "reset"
            ? await auth.resetPasswordForEmail(address, {
                redirectTo: workspaceUrl(),
              })
            : mode === "change"
              ? await auth.updateUser({ password })
              : await auth.signInWithPassword({ email: address, password });
      if (error) {
        setMessage(
          error.code === "invalid_credentials"
            ? t(
                "Check your email and password or use the password link.",
                "ईमेल और पासवर्ड जाँचें या पासवर्ड लिंक लें।",
                "ईमेल आणि पासवर्ड तपासा किंवा पासवर्ड लिंक वापरा.",
              )
            : error.message,
        );
        return;
      }
      if (mode === "change") {
        await done?.();
        return;
      }
      if (resend || mode !== "login") {
        switchMode("login");
        setMessage(
          mode === "reset"
            ? t(
                "If you have an account, check your email to set a password.",
                "खाता होने पर पासवर्ड सेट करने के लिए अपना ईमेल देखें।",
                "खाते असल्यास पासवर्ड सेट करण्यासाठी ईमेल तपासा.",
              )
            : t(
                "Check your email to verify your address and set your password.",
                "ईमेल से खाता सत्यापित करें। पहले से खाता है तो लॉग इन करें या पासवर्ड सेट करें।",
                "ईमेलद्वारे खाते सत्यापित करा. आधीच खाते असल्यास लॉग इन करा किंवा पासवर्ड सेट करा.",
              ),
        );
      }
    } catch {
      setMessage(
        t("Connection failed. Try again.", "फिर कोशिश करें।", "पुन्हा प्रयत्न करा."),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form key={mode} onSubmit={submit}>
      {mode === "login" && setupEmail && (
        <p role="status">
          Password saved. Sign in with this verified email to open your society.
        </p>
      )}
      {mode === "register" && (
        <p>
          {t(
            "Enter your email. Open the link to set your password before accessing a society.",
            "एक बार ईमेल सत्यापित करें। इस डिवाइस पर लॉग इन रहें।",
            "एकदा ईमेल सत्यापित करा. या डिव्हाइसवर लॉग इन राहा.",
          )}
        </p>
      )}
      {mode === "reset" && (
        <p>
          {t(
            "Use your registered email, including if you previously used email links.",
            "अपने खाते का ईमेल दर्ज करें।",
            "तुमच्या खात्याचा ईमेल वापरा.",
          )}
        </p>
      )}
      {!done && (
        <label>
          {tr("Email address")}
          <input
            type="email"
            name="email"
            autoComplete="username"
            required
            value={email}
            readOnly={!!setupEmail && mode === "login"}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
      )}
      {mode !== "reset" && mode !== "register" && (
        <label>
          {creating
            ? t(
                "New password (8+ characters)",
                "नया पासवर्ड (8+ अक्षर)",
                "नवीन पासवर्ड (८+ अक्षरे)",
              )
            : t("Password", "पासवर्ड", "पासवर्ड")}
          <input
            type="password"
            name="password"
            required
            minLength={creating ? 8 : undefined}
            autoComplete={creating ? "new-password" : "current-password"}
          />
        </label>
      )}
      {creating && (
        <label>
          {t("Confirm password", "पासवर्ड दोहराएँ", "पासवर्ड पुन्हा लिहा")}
          <input
            type="password"
            name="confirm"
            required
            autoComplete="new-password"
          />
        </label>
      )}
      <button disabled={busy}>{busy ? "…" : labels[mode]}</button>
      {message && <p role="status">{message}</p>}
      {!done && (
        <button
          disabled={busy}
          type="button"
          className="link"
          onClick={() => switchMode(mode === "login" ? "register" : "login")}
        >
          {mode === "login" ? labels.register : labels.login}
        </button>
      )}
      {mode === "login" && (
        <button
          disabled={busy}
          type="button"
          className="link"
          onClick={() => switchMode("reset")}
        >
          {t(
            "Forgot or need to set a password?",
            "पासवर्ड भूले या सेट करना है?",
            "पासवर्ड विसरलात किंवा सेट करायचा आहे?",
          )}
        </button>
      )}
      {mode === "login" && !setupEmail && email.trim() && (
        <button
          className="link"
          disabled={busy}
          type="button"
          onClick={(e) => {
            const form = e.currentTarget.form!;
            const field = form.elements.namedItem("email") as HTMLInputElement;
            if (field.reportValidity()) void request(form, true);
          }}
        >
          {t(
            "Resend verification email",
            "सत्यापन ईमेल फिर भेजें",
            "पडताळणी ईमेल पुन्हा पाठवा",
          )}
        </button>
      )}
    </form>
  );
}
