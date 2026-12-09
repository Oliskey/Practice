"use client";

import { useState } from "react";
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
