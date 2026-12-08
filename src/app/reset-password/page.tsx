"use client";
import { useEffect, useState } from "react";

export default function ResetPassword() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setToken(new URLSearchParams(window.location.search).get("token") || ""); }, []);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMessage("");
    if (password !== confirm) { setMessage("The passwords do not match."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/reset-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, password }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not reset password.");
      setDone(true); setMessage("Your password has been changed. You can now sign in.");
      setPassword(""); setConfirm("");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Please try again."); }
    finally { setBusy(false); }
  }
  return <main className="auth-shell"><div className="auth-card"><a className="brand" href="/">OLISKEY<span>CANVA ACADEMY</span></a><p className="eyebrow">ACCOUNT SECURITY</p><h1>Set a new password</h1><p className="muted">Choose a new password with at least 12 characters.</p>{!token?<p className="error">This reset link is missing or invalid. Request a new one.</p>:<form onSubmit={submit}><label>New password<input required minLength={12} type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/></label><label>Confirm new password<input required minLength={12} type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>{message&&<p className={done?"muted":"error"}>{message}</p>}<button className="primary full" disabled={busy||done}>{busy?"Saving…":"Change password"}</button></form>}<p className="tiny"><a href="/login">Return to sign in</a> · <a href="/forgot-password">Request another link</a></p></div></main>;
}