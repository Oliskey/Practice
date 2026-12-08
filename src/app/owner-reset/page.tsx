"use client";
import { useState } from "react";
import { useEffect } from "react";

export default function OwnerPasswordReset() {
  const [token, setToken] = useState("");
  useEffect(() => { setToken(new URLSearchParams(window.location.search).get("token") || ""); }, []);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");
    if (password !== confirm) { setMessage("The passwords do not match."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/owner-reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, password }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not reset password.");
      setMessage("Password changed successfully. You can now sign in.");
      setPassword(""); setConfirm("");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Please try again."); }
    finally { setBusy(false); }
  }
  return <main className="auth-shell"><div className="auth-card"><a className="brand" href="/">OLISKEY<span>CANVA ACADEMY</span></a><p className="eyebrow">ACCOUNT SECURITY</p><h1>Set a new password</h1><p className="muted">Choose a new password for the academy owner account. Use at least 12 characters.</p><form onSubmit={submit}><label>New password<input required minLength={12} type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} /></label><label>Confirm new password<input required minLength={12} type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} /></label>{message && <p className={message.startsWith("Password changed") ? "success" : "error"}>{message}</p>}<button className="primary full" disabled={busy || !token}>{busy ? "Saving…" : "Change password"}</button></form><p className="tiny"><a href="/login">Return to sign in</a></p></div></main>;
}
