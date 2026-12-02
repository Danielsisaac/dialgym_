"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { practiceRoles } from "@/lib/practice-roles";
import { ThemePreference, ThemeToggle } from "@/components/SignedInTheme";

export default function PracticeSettingsPage() {
  const [practiceRole, setPracticeRole] = useState("cold_caller");
  const [customRole, setCustomRole] = useState("");
  const [defaultDifficulty, setDefaultDifficulty] = useState("standard");
  const [defaultConversationStyle, setDefaultConversationStyle] = useState("mixed");
  const [email, setEmail] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [practiceMessage, setPracticeMessage] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");

  useEffect(() => {
    fetch("/api/profile", { cache: "no-store" }).then(async response => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setPracticeRole(result.profile.practice_role ?? "cold_caller");
      setCustomRole(result.profile.custom_role ?? "");
      setDefaultDifficulty(result.profile.default_difficulty ?? "standard");
      setDefaultConversationStyle(result.profile.default_conversation_style ?? "mixed");
      setEmail(result.email ?? "");
      setNewEmail(result.email ?? "");
      setLoaded(true);
    }).catch(error => setPracticeMessage(error instanceof Error ? error.message : "Settings could not be loaded."));
  }, []);

  async function savePractice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setPracticeMessage("");
    try {
      const response = await fetch("/api/profile", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ practiceRole, customRole, defaultDifficulty, defaultConversationStyle }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setPracticeMessage("Practice defaults saved.");
    } catch (error) { setPracticeMessage(error instanceof Error ? error.message : "Practice defaults could not be saved."); }
    finally { setBusy(false); }
  }

  async function saveEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setEmailMessage("");
    try {
      const { data, error } = await createClient().auth.updateUser({ email: newEmail.trim() });
      if (error) throw error;
      if (data.user?.email) setEmail(data.user.email);
      setEmailMessage("Email update requested. If email confirmation is enabled, follow the confirmation link sent to your new address.");
    } catch (error) { setEmailMessage(error instanceof Error ? error.message : "Email could not be updated."); }
    finally { setBusy(false); }
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setPasswordMessage("");
    if (newPassword.length < 8) { setPasswordMessage("Use a password with at least 8 characters."); setBusy(false); return; }
    if (newPassword !== confirmPassword) { setPasswordMessage("The passwords do not match."); setBusy(false); return; }
    try {
      const { error } = await createClient().auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword(""); setConfirmPassword(""); setPasswordMessage("Password updated.");
    } catch (error) { setPasswordMessage(error instanceof Error ? error.message : "Password could not be updated."); }
    finally { setBusy(false); }
  }

  return <main className="practice-shell">
    <header className="practice-header"><Link href="/practice/new" className="practice-brand">DialGym</Link><div><Link href="/practice/new" className="progress-link">Practice</Link><ThemeToggle /></div></header>
    <p className="practice-eyebrow" style={{ marginTop: 34 }}>ACCOUNT SETTINGS</p>
    <h1 className="practice-new-title">Settings</h1>
    <p className="practice-intro">Set your practice defaults and manage your account.</p>

    <section className="settings-section">
      <h2>Practice defaults</h2>
      <p>These are selected automatically for new sessions. You can still change them before each session.</p>
      <form className="uploader-card role-settings-form" onSubmit={savePractice}>
        <label>Practice as<select required value={practiceRole} onChange={event => setPracticeRole(event.target.value)}>{practiceRoles.map(role => <option key={role.value} value={role.value}>{role.label}</option>)}</select></label>
        {practiceRole === "other" && <label>Describe your role<input required maxLength={80} value={customRole} onChange={event => setCustomRole(event.target.value)} placeholder="For example, patient intake coordinator" /></label>}
        <label>Default difficulty<select value={defaultDifficulty} onChange={event => setDefaultDifficulty(event.target.value)}><option value="warmup">Warm-up</option><option value="standard">Standard</option><option value="tough">Tough</option></select></label>
        <label>Default conversation style<select value={defaultConversationStyle} onChange={event => setDefaultConversationStyle(event.target.value)}><option value="mixed">Mixed</option><option value="calm">Calm</option><option value="upbeat">Upbeat</option><option value="distracted">Distracted</option><option value="skeptical">Skeptical</option><option value="frustrated">Frustrated</option></select></label>
        <button className="practice-action" disabled={!loaded || busy}>{busy ? "Saving…" : "Save practice defaults"}</button>
        <p className="uploader-message" aria-live="polite">{practiceMessage}</p>
      </form>
    </section>

    <section className="settings-section">
      <h2>Experience</h2>
      <p>Your theme is saved in this browser and applies across practice pages.</p>
      <div className="uploader-card settings-card"><ThemePreference /></div>
    </section>

    <section className="settings-section">
      <h2>Account</h2>
      <p>Changing your email may require confirming the new address from an email message.</p>
      <form className="uploader-card role-settings-form" onSubmit={saveEmail}>
        <label>Current email<input value={email} readOnly /></label>
        <label>New email<input required type="email" autoComplete="email" value={newEmail} onChange={event => setNewEmail(event.target.value)} /></label>
        <button className="practice-action" disabled={!loaded || busy || newEmail.trim().toLowerCase() === email.toLowerCase()}>{busy ? "Updating…" : "Update email"}</button>
        <p className="uploader-message" aria-live="polite">{emailMessage}</p>
      </form>
      <form className="uploader-card role-settings-form account-form" onSubmit={savePassword}>
        <label>New password<input required type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={event => setNewPassword(event.target.value)} /></label>
        <label>Confirm new password<input required type="password" autoComplete="new-password" minLength={8} value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} /></label>
        <button className="practice-action" disabled={!loaded || busy || !newPassword || !confirmPassword}>{busy ? "Updating…" : "Update password"}</button>
        <p className="uploader-message" aria-live="polite">{passwordMessage}</p>
      </form>
    </section>
    <Link href="/practice/new" className="back-link">← Back to practice</Link>
  </main>;
}
