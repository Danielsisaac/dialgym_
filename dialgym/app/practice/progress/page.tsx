import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ThemeToggle } from "@/components/SignedInTheme";
import { roleLabel } from "@/lib/practice-roles";

const labels: Record<string, string> = { script_fidelity: "Script fidelity", concise_delivery: "Concise delivery", objection_handling: "Objection handling", attention_recovery: "Attention recovery", tone_adaptation: "Tone adaptation" };

export default async function ProgressPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: sessions, error } = await supabase.from("sessions").select("id, script_id, practice_role, custom_role, status, outcome, rounds_completed, score_summary, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20);
  if (error) {
    console.error("Learning curve session query failed", error.message);
    return <main className="practice-shell"><h1>Learning curve</h1><p>Session history couldn’t be loaded. Please refresh in a moment.</p></main>;
  }
  const scriptIds = [...new Set((sessions ?? []).map(session => session.script_id))];
  const { data: scripts, error: scriptsError } = scriptIds.length
    ? await supabase.from("scripts").select("id, original_filename").eq("user_id", user.id).in("id", scriptIds)
    : { data: [], error: null };
  if (scriptsError) console.error("Learning curve script-name query failed", scriptsError.message);
  const scriptNames = new Map((scripts ?? []).map(script => [script.id, script.original_filename]));
  const completed = (sessions ?? []).filter(session => session.rounds_completed > 0);
  const timeline = [...completed].reverse().map(session => {
    const scores = session.score_summary as Record<string, number> | null;
    const values = Object.keys(labels).map(key => Number(scores?.[key])).filter(Number.isFinite);
    return { id: session.id, createdAt: session.created_at, status: session.status, average: values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0 };
  });
  const averages = Object.keys(labels).map(key => {
    const values = completed.map(session => Number((session.score_summary as Record<string, unknown> | null)?.[key])).filter(Number.isFinite);
    return { key, value: values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length * 10) / 10 : 0 };
  });
  return <main className="practice-shell progress-shell">
    <header className="practice-header"><Link className="practice-brand" href="/">DialGym</Link><div><Link href="/practice/new" className="progress-link">New practice</Link><ThemeToggle /></div></header>
    <p className="practice-eyebrow">YOUR PRACTICE HISTORY</p><h1>Learning curve</h1>
    {completed.length === 0 ? <section className="learning-empty-state"><div className="learning-empty-photo-placeholder" aria-hidden="true">🎣</div><p>Complete a practice session and let’s get your confidence back on track.</p></section> : <>
    <section className="progress-summary"><h2>Average skill scores</h2><div className="score-grid">{averages.map(item => <span key={item.key}>{labels[item.key]}<strong>{item.value ? `${item.value}/5` : "No scores yet"}</strong></span>)}</div><p>Based on {completed.length} practice session{completed.length === 1 ? "" : "s"} with at least one answer.</p></section>
    <section className="trend-card"><h2>Session trend</h2><ol className="trend-bars" aria-label="Average coaching score by session, oldest to newest">{timeline.map((item, index) => <li key={item.id} title={`Session ${index + 1}: ${item.average.toFixed(1)} out of 5`}><div className="trend-bar-track"><span style={{ height: `${Math.max(7, item.average / 5 * 100)}%` }} /></div><small>{new Date(item.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</small></li>)}</ol><p className="trend-caption">Average of the five coaching scores per session.</p></section></>}
    <section className="history-list"><h2>Saved sessions</h2>{sessions?.length ? sessions.map(session => {
      const title = scriptNames.get(session.script_id) ?? "Company script";
      return <article className="history-row" key={session.id}><div><strong>{title}</strong><span>{roleLabel(session.practice_role, session.custom_role)} · {new Date(session.created_at).toLocaleDateString()} · {session.rounds_completed} answers</span></div><div className="history-outcome"><b className={`status-${session.status}`}>{session.status === "passed" ? "Goal reached" : session.status === "failed" ? "Round limit" : session.status === "abandoned" ? "Ended early" : "In progress"}</b><Link href={`/practice/${session.id}`}>{session.status === "in_progress" ? "Resume" : "Review"}</Link></div></article>;
    }) : <p>No saved sessions yet. Start practicing to build your history.</p>}</section>
  </main>;
}
