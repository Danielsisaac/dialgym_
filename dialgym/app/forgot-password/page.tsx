"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)) {
        throw new Error("Password recovery is not configured yet.");
      }
      const supabase = createClient();
      const { error: recoveryError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      if (recoveryError) throw recoveryError;
      setMessage("Check your email for a password reset link. The link will take you back here to choose a new password.");
    } catch (caught) {
      setError(true);
      setMessage(caught instanceof Error ? caught.message : "We could not send the reset email. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-page"><div className="auth-card">
    <Link href="/" className="auth-brand"><span className="brand-mark">D</span><span>DialGym</span></Link>
    <h1>Reset your password</h1>
    <p className="auth-subtitle">Enter the email address on your account and we’ll send you a reset link.</p>
    <form className="auth-form" onSubmit={submit}>
      <label>Email<input required type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} /></label>
      <button className="button button-primary auth-submit" disabled={busy} type="submit">{busy ? "Sending…" : "Send reset link"}</button>
    </form>
    {message && <p aria-live="polite" className={`auth-message ${error ? "is-error" : ""}`}>{message}</p>}
    <div className="auth-switch"><Link href="/login">Back to login</Link></div>
  </div></main>;
}
