import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ScriptUploader from "@/components/ScriptUploader";
import { ThemeToggle } from "@/components/SignedInTheme";
import PracticeRoleSetup from "@/components/PracticeRoleSetup";

export default async function NewPracticePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("practice_role, custom_role, onboarding_complete, default_difficulty, default_conversation_style").eq("id", user.id).single();
  const practiceRole = profile?.practice_role ?? "cold_caller";
  const customRole = profile?.custom_role ?? "";
  const defaultDifficulty = profile?.default_difficulty ?? "standard";
  const defaultConversationStyle = profile?.default_conversation_style ?? "mixed";
  const onboardingComplete = profile?.onboarding_complete ?? false;

  return <main className="practice-shell">
    <header className="practice-header"><Link href="/" className="practice-brand">DialGym</Link><div>{onboardingComplete && <><Link href="/practice/progress" className="progress-link">Learning curve</Link><Link href="/practice/settings" className="progress-link">Settings</Link></>}<ThemeToggle /></div></header>
    {onboardingComplete ? <>
      <p className="practice-eyebrow" style={{ marginTop: 34 }}>PRACTICE AS {customRole && practiceRole === "other" ? customRole.toUpperCase() : practiceRole.replaceAll("_", " ").toUpperCase()}</p>
      <h1 className="practice-new-title">Your practice space is ready.</h1>
      <p className="practice-intro">Your privacy, your script, your own personal coach.</p>
      <div className="practice-upload"><ScriptUploader practiceRole={practiceRole} customRole={customRole} defaultDifficulty={defaultDifficulty} defaultConversationStyle={defaultConversationStyle} /></div>
    </> : <>
      <p className="practice-eyebrow" style={{ marginTop: 34 }}>LET’S SET UP YOUR PRACTICE</p>
      <h1 className="practice-new-title">Choose your practice role.</h1>
      <div className="practice-upload"><PracticeRoleSetup /></div>
    </>}
    <Link href="/" className="back-link">← Back to home</Link>
  </main>;
}
