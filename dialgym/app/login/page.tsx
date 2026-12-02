"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type AuthMode = "signup" | "signin";

function friendlyAuthError(error: { code?: string; message: string }) {
  if (error.code === "email_not_confirmed" || /email not confirmed/i.test(error.message)) {
    return "Please confirm your email from the verification message before signing in.";
  }
  if (error.code === "invalid_credentials" || /invalid login credentials/i.test(error.message)) {
    return "Email or password is incorrect. Check both and try again.";
  }
  if (/user already registered/i.test(error.message)) {
    return "An account already uses this email. Choose Sign in below.";
  }
  return error.message;
}

export default function LoginPage() {
  const [mode, setMode] = useState<AuthMode>("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checkingExisting, setCheckingExisting] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("error") === "verification_failed") {
      setMode("signin");
      setMessageIsError(true);
      setMessage("That verification link could not be completed. It may have expired; request a new email and try again.");
    }
  }, []);

  function switchMode(next: AuthMode) {
    setMode(next);
    setMessage("");
    setMessageIsError(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setMessageIsError(false);

    try {
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)) {
        throw new Error("Sign-in is not configured yet. Add the Supabase URL and anon key to .env.local, then restart the dev server.");
      }

      const supabase = createClient();
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/practice/new` },
        });
        const existingAccount = Boolean(error && (error.code === "user_already_exists" || /user already registered|already been registered/i.test(error.message)))
          || Boolean(!error && data.user && data.user.identities?.length === 0);
        if (existingAccount) {
          setCheckingExisting(true);
          setMessageIsError(false);
          setMessage("We found your account. Signing you in securely…");
          const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
          if (!signInError) {
            window.location.assign("/practice/new");
            return;
          }
          setMode("signin");
          setMessageIsError(false);
          setMessage(signInError.code === "email_not_confirmed"
            ? "An account already exists for this email. Confirm your email, then sign in below."
            : "An account already exists for this email. Please sign in below with your password.");
          return;
        }
        if (error) throw error;
        if (data.session) {
          window.location.assign("/practice/new");
          return;
        }
        setMessage("Check your email for the verification link. After confirming, come back here and sign in.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        window.location.assign("/practice/new");
        return;
      }
    } catch (error) {
      setMessageIsError(true);
      setMessage(error instanceof Error ? friendlyAuthError(error) : "Sign-in failed. Please try again.");
    } finally {
      setCheckingExisting(false);
      setBusy(false);
    }
  }

  const signingIn = mode === "signin";

  return <main className="auth-page">
    <div className="auth-card">
      <Link href="/" className="auth-brand"><span className="brand-mark">D</span><span>DialGym</span></Link>
      <h1>{signingIn ? "Welcome back" : "Create your account"}</h1>
      <p className="auth-subtitle">{signingIn ? "Sign in to get back to your practice." : "Start getting your reps in before the real call."}</p>

      <form className="auth-form" onSubmit={submit}>
        <label>Email
          <input required type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} />
        </label>
        <label>Password
          <input required minLength={signingIn ? undefined : 8} type="password" autoComplete={signingIn ? "current-password" : "new-password"} value={password} onChange={event => setPassword(event.target.value)} />
        </label>
        {signingIn && <Link className="auth-forgot-link" href="/forgot-password">Forgot password?</Link>}
        <button className="button button-primary auth-submit" disabled={busy} type="submit">
          {busy ? "Please wait..." : signingIn ? "Sign in" : "Create account"}
        </button>
      </form>

      <div className="auth-switch">
        <span>{signingIn ? "New to DialGym?" : "Already registered?"}</span>
        <button type="button" onClick={() => switchMode(signingIn ? "signup" : "signin")}>
          {signingIn ? "Create an account" : "Sign in"}
        </button>
      </div>
      {message && <p aria-live="polite" className={`auth-message ${messageIsError ? "is-error" : ""}`}>{message}</p>}
      <p className="auth-privacy">Your privacy, your script, your own personal coach.</p>
    </div>
    {checkingExisting && <div className="auth-loading-overlay" role="status" aria-live="polite"><span className="auth-spinner" aria-hidden="true"/><strong>Checking your account</strong><span>Signing you in securely…</span></div>}
  </main>;
}
