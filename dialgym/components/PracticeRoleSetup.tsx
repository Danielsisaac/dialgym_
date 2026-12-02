"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { practiceRoles } from "@/lib/practice-roles";

export default function PracticeRoleSetup() {
  const router = useRouter();
  const [practiceRole, setPracticeRole] = useState("cold_caller");
  const [customRole, setCustomRole] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/profile", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ practiceRole, customRole, defaultDifficulty: "standard", defaultConversationStyle: "mixed" }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Your practice role could not be saved.");
      router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Your practice role could not be saved."); }
    finally { setBusy(false); }
  }

  return <section className="uploader-card role-settings-form">
    <h2>What would you like to practice as?</h2>
    <p className="uploader-help">Choose a role to tailor your practice scenarios, coaching, and goals. You can change it later in Settings.</p>
    <form className="role-settings-form" onSubmit={save}>
      <label>Practice role<select required value={practiceRole} onChange={event => setPracticeRole(event.target.value)}>{practiceRoles.map(role => <option key={role.value} value={role.value}>{role.label}</option>)}</select></label>
      {practiceRole === "other" && <label>Describe your role<input required maxLength={80} value={customRole} onChange={event => setCustomRole(event.target.value)} placeholder="For example, patient intake coordinator" /></label>}
      <button className="practice-action" disabled={busy}>{busy ? "Saving…" : "Continue"}</button>
      <p className="uploader-message" aria-live="polite">{message}</p>
    </form>
  </section>;
}
