import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { continueRoleplay, moodDelivery, type CallerMood } from "@/lib/llm/roleplay";

type Cadence = { speakingWpm: number | null; averagePauseSeconds: number | null; pauseCount: number; measuredWords: number };
type Turn = { type: string; round?: number; text?: string; at?: string; mood?: CallerMood; deliveryCue?: string; scores?: Record<string, number>; transferChecks?: Record<string, boolean>; coaching?: string; wordCount?: number; speakingWpm?: number | null; averagePauseSeconds?: number | null; pauseCount?: number };
const scoreKeys = ["script_fidelity", "concise_delivery", "objection_handling", "attention_recovery", "tone_adaptation"] as const;

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue practice." }, { status: 401 });
  let admin: ReturnType<typeof createAdminClient>;
  try { admin = createAdminClient(); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Session saving is not configured." }, { status: 503 }); }
  const body = await request.json().catch(() => null);
  if (!body || typeof body.sessionId !== "string" || typeof body.answer !== "string") return NextResponse.json({ error: "Send an answer to continue." }, { status: 400 });
  const answer = body.answer.trim();
  if (!answer || answer.length > 6000) return NextResponse.json({ error: "Answers must be between 1 and 6,000 characters." }, { status: 400 });
  const duration = typeof body.speakingDurationSeconds === "number" && body.speakingDurationSeconds > 0 && body.speakingDurationSeconds <= 180 ? body.speakingDurationSeconds : undefined;
  const rawCadence = body.cadence;
  const cadence: Cadence | undefined = rawCadence && typeof rawCadence === "object"
    && (rawCadence.speakingWpm === null || (Number.isInteger(rawCadence.speakingWpm) && rawCadence.speakingWpm >= 0 && rawCadence.speakingWpm <= 1000))
    && (rawCadence.averagePauseSeconds === null || (typeof rawCadence.averagePauseSeconds === "number" && rawCadence.averagePauseSeconds >= 0 && rawCadence.averagePauseSeconds <= 60))
    && Number.isInteger(rawCadence.pauseCount) && rawCadence.pauseCount >= 0 && rawCadence.pauseCount <= 500
    && Number.isInteger(rawCadence.measuredWords) && rawCadence.measuredWords >= 0 && rawCadence.measuredWords <= 6000
    ? rawCadence as Cadence : undefined;
  const { data: session } = await admin.from("sessions").select("id, script_id, difficulty, practice_role, custom_role, generated_script, practice_context, transcript, rounds_completed, status, updated_at").eq("id", body.sessionId).eq("user_id", user.id).single();
  if (!session) return NextResponse.json({ error: "Session not found." }, { status: 404 });
  if (session.status !== "in_progress") return NextResponse.json({ error: "This session has already ended." }, { status: 409 });
  const { data: script } = await supabase.from("scripts").select("extracted_text").eq("id", session.script_id).eq("user_id", user.id).single();
  if (!script) return NextResponse.json({ error: "The session script is no longer available." }, { status: 404 });
  const round = session.rounds_completed + 1;
  const transcript = Array.isArray(session.transcript) ? session.transcript as Turn[] : [];
  const currentProspect = [...transcript].reverse().find(item => item.type === "prospect");
  const currentMood = currentProspect?.mood ?? "calm";
  try {
    const result = await continueRoleplay(script.extracted_text, transcript.filter(item => item.type === "trainee" || item.type === "prospect").map(item => ({ role: item.type === "trainee" ? "user" as const : "assistant" as const, content: item.type === "prospect" ? `[Conversation partner style: ${item.mood ?? "unknown"}] ${item.text ?? ""}` : item.text ?? "" })), answer, round, session.difficulty, currentMood, duration, cadence, session.practice_role, session.custom_role, session.generated_script, session.practice_context);
    const wordCount = answer.split(/\s+/).filter(Boolean).length;
    const speakingWpm = duration ? Math.round(wordCount / duration * 60) : null;
    const now = new Date().toISOString();
    const added: Turn[] = [
      { type: "trainee", round, text: answer, at: now, wordCount, speakingWpm: cadence?.speakingWpm ?? speakingWpm, averagePauseSeconds: cadence?.averagePauseSeconds ?? null, pauseCount: cadence?.pauseCount ?? 0 },
      { type: "prospect", round: round + 1, text: result.prospectReply, mood: result.callerMood, deliveryCue: moodDelivery[result.callerMood], at: now },
      { type: "coaching", round, text: result.coaching, scores: result.scores, transferChecks: result.transferChecks, at: now },
    ];
    const allTurns = [...transcript, ...added];
    const previousScores = transcript.filter(item => item.type === "coaching" && item.scores).map(item => item.scores!);
    const scoredTurns = [...previousScores, result.scores];
    const summary = Object.fromEntries(scoreKeys.map(key => [key, Math.round(scoredTurns.reduce((sum, scores) => sum + (scores[key] ?? 0), 0) / scoredTurns.length * 10) / 10]));
    const allTransferChecksMet = Object.values(result.transferChecks).every(Boolean);
    const passed = result.decision === "goal_reached" && allTransferChecksMet;
    const failed = !passed && round >= 10;
    const status = passed ? "passed" : failed ? "failed" : "in_progress";
    const { data: updated, error: updateError } = await admin.from("sessions").update({ transcript: allTurns, rounds_completed: round, score_summary: summary, transfer_checks: result.transferChecks, status, outcome: passed ? "goal_reached" : failed ? "round_limit" : null, finished_at: passed || failed ? now : null, updated_at: now }).eq("id", session.id).eq("user_id", user.id).eq("updated_at", session.updated_at).select("id").maybeSingle();
    if (updateError) {
      console.error("Session turn save failed", updateError.message);
      return NextResponse.json({ error: "Your turn could not be saved. Please retry." }, { status: 500 });
    }
    if (!updated) return NextResponse.json({ error: "This session changed while your answer was being processed. Reload it before continuing." }, { status: 409 });
    if (status !== "in_progress") {
      const { count } = await admin.from("sessions").select("id", { count: "exact", head: true }).eq("script_id", session.script_id).eq("status", "in_progress");
      if (!count) { const { error: clearError } = await admin.from("scripts").update({ extracted_text: "" }).eq("id", session.script_id).eq("user_id", user.id); if (clearError) console.error("Completed-script cleanup failed", clearError.message); }
    }
    return NextResponse.json({ round, coaching: result.coaching, scores: result.scores, prospectReply: result.prospectReply, speakingWpm: cadence?.speakingWpm ?? speakingWpm, averagePauseSeconds: cadence?.averagePauseSeconds ?? null, status, scoreSummary: summary });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "The AI could not complete this turn." }, { status: 503 });
  }
}
