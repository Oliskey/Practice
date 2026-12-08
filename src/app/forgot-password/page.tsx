"use client";
import { useState } from "react";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/auth/forgot-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not send reset email.");
      setMessage("If an account exists for that email, a password reset link has been sent. Check your inbox and spam folder.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Please try again."); }
    finally { setBusy(false); }
  }
  return <main className="auth-shell"><div className="auth-card"><a className="brand" href="/">OLISKEY<span>CANVA ACADEMY</span></a><p className="eyebrow">ACCOUNT RECOVERY</p><h1>Forgot your password?</h1><p className="muted">Enter the email address linked to your academy account. We’ll send you a secure link to set a new password.</p><form onSubmit={submit}><label>Email address<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>{message&&<p className="muted">{message}</p>}<button className="primary full" disabled={busy}>{busy?"Sending…":"Send reset link"}</button></form><p className="tiny"><a href="/login">Return to sign in</a></p></div></main>;
}