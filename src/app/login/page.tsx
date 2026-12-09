"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Role = "STUDENT" | "TEACHER";

export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [role, setRole] = useState<Role>("STUDENT");
  const [form, setForm] = useState({ name: "", email: "", password: "", classCode: "", setupCode: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("googleError");
    if (!code) return;
    const messages: Record<string, string> = {
      not_configured: "Google sign-in is not configured yet. Please contact the academy owner.",
      state: "Google sign-in could not be verified. Please try again.",
      exchange: "Google could not complete sign-in. Please try again.",
      token: "Google did not return a valid sign-in token. Please try again.",
      unverified: "Please use a Google account with a verified email address.",
      failed: "Google sign-in failed. Please try again."
    };
    setError(messages[code] || messages.failed);
    window.history.replaceState({}, "", "/login");
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/" + (mode === "login" ? "login" : "register"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, role })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Something went wrong.");
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function changeMode(nextMode: "login" | "register") {
    setMode(nextMode);
    setError("");
    setShowPassword(false);
  }

  return (
    <main className="auth-shell">
      <div className="auth-card">
        <a className="brand" href="/">OLISKEY<span>CANVA ACADEMY</span></a>
        <p className="eyebrow">LEARN • CREATE • GROW</p>
        <h1>{mode === "login" ? "Welcome back" : "Create your account"}</h1>
        <p className="muted">A simple place to learn graphic design, practise and share your work.</p>

        <div className="switcher">
          <button type="button" className={mode === "login" ? "selected" : ""} onClick={() => changeMode("login")}>Sign in</button>
          <button type="button" className={mode === "register" ? "selected" : ""} onClick={() => changeMode("register")}>Create account</button>
        </div>

        {mode === "login" && (
          <>
            <a className="google-signin" href="/api/auth/google">
              <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.76 7.18l7.73 6C44.42 37.96 46.98 31.86 46.98 24.55Z"/><path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.52 2.56 10.78l7.97-6.19Z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.14 1.45-4.89 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"/></svg>
              Continue with Google
            </a>
            <div className="auth-divider"><span>or sign in with email</span></div>
          </>
        )}

        <form onSubmit={submit}>
          {mode === "register" && (
            <>
              <label>Your name
                <input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Your full name" />
              </label>

              <label>Account type</label>
              <div className="switcher" role="group" aria-label="Choose account type">
                <button type="button" className={role === "STUDENT" ? "selected" : ""} onClick={() => setRole("STUDENT")}>Student</button>
                <button type="button" className={role === "TEACHER" ? "selected" : ""} onClick={() => setRole("TEACHER")}>Teacher</button>
              </div>

              {role === "TEACHER" && (
                <label>Teacher access code
                  <input required type="password" value={form.setupCode} onChange={e => setForm({ ...form, setupCode: e.target.value })} placeholder="Ask the academy owner" autoComplete="off" />
                </label>
              )}
            </>
          )}

          <label>Email address
            <input required type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" autoComplete="email" />
          </label>
          <label>Password
            <span className="password-field">
              <input required minLength={8} type={showPassword ? "text" : "password"} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="At least 8 characters" autoComplete={mode === "login" ? "current-password" : "new-password"} />
              <button className="password-visibility" type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}>
                {showPassword ? "Hide" : "Show"}
              </button>
            </span>
          </label>

          {mode === "login" && <div className="forgot-row"><a href="/forgot-password">Forgot password?</a></div>}
          {error && <p className="error" role="alert">{error}</p>}
          <button className="primary full" disabled={busy}>
            {busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>

        <p className="tiny">
          {mode === "login"
            ? "Use the email and password linked to your account."
            : role === "STUDENT"
              ? "Create your account without a class code. You will be asked to choose your class after 10 minutes."
              : "Teacher accounts need a private access code from the academy owner."}
        </p>
      </div>
    </main>
  );
}
