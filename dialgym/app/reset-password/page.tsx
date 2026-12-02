"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type RecoveryState = "checking" | "ready" | "invalid" | "complete";

export default function ResetPasswordPage() {
  const [state, setState] = useState<RecoveryState>("checking");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const supabase = createClient();
    supabase.auth.getUser().then(({ data, error }) => {
      if (active) setState(!error && data.user ? "ready" : "invalid");
    }).catch(() => { if (active) setState("invalid"); });
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (password !== confirmPassword) {
      setMessage("The passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      await supabase.auth.signOut();
      setState("complete");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Your password could not be changed. Please request a new reset link.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-page"><div className="auth-card">
    <Link href="/" className="auth-brand"><span className="brand-mark">D</span><span>DialGym</span></Link>
    {state === "checking" && <><h1>Checking reset link</h1><p className="auth-subtitle">Please wait while we verify your email link.</p><div className="auth-inline-loading" role="status"><span className="auth-spinner" aria-hidden="true" /></div></>}
    {state === "invalid" && <><h1>Reset link unavailable</h1><p className="auth-subtitle">This link may have expired or already been used. Request a new one to continue.</p><div className="auth-switch"><Link href="/forgot-password">Request another link</Link><Link href="/login">Back to login</Link></div></>}
    {state === "ready" && <>
      <h1>Choose a new password</h1>
      <p className="auth-subtitle">Use at least 8 characters for your new password.</p>
      <form className="auth-form" onSubmit={submit}>
        <label>New password<input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} /></label>
        <label>Confirm new password<input required minLength={8} type="password" autoComplete="new-password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} /></label>
        <button className="button button-primary auth-submit" disabled={busy} type="submit">{busy ? "Changing password…" : "Change password"}</button>
      </form>
      {message && <p aria-live="polite" className="auth-message is-error">{message}</p>}
    </>}
    {state === "complete" && <><h1>Password changed</h1><p className="auth-subtitle">Your password has been updated. Sign in with your new password to continue.</p><div className="auth-switch"><Link href="/login">Back to login</Link></div></>}
  </div></main>;
}
