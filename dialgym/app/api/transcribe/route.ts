import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to transcribe your reply." }, { status: 401 });
  if (!process.env.GROQ_API_KEY) return NextResponse.json({ error: "Voice transcription is not configured. You can type your reply instead." }, { status: 503 });
  const form = await request.formData();
  const sessionId = form.get("sessionId");
  const audio = form.get("audio");
  if (typeof sessionId !== "string" || !(audio instanceof File)) return NextResponse.json({ error: "A recording is required." }, { status: 400 });
  if (!audio.size || audio.size > 25 * 1024 * 1024) return NextResponse.json({ error: "Recording must be under 25 MB." }, { status: 413 });
  try {
    const admin = createAdminClient();
    const { data: session } = await admin.from("sessions").select("script_id, status").eq("id", sessionId).eq("user_id", user.id).single();
    if (!session || session.status !== "in_progress") return NextResponse.json({ error: "Active session not found." }, { status: 404 });
    const { data: script } = await supabase.from("scripts").select("extracted_text").eq("id", session.script_id).eq("user_id", user.id).single();
    const scriptTerms = (script?.extracted_text ?? "").match(/\b[A-Z][A-Za-z0-9&.-]{2,}\b/g) ?? [];
    const vocabulary = [...new Set(scriptTerms)].slice(0, 25).join(", ").slice(0, 250);
    const upload = new FormData();
    upload.set("file", audio, audio.name || "reply.webm");
    upload.set("model", "whisper-large-v3"); upload.set("language", "en"); upload.set("temperature", "0"); upload.set("response_format", "verbose_json"); upload.append("timestamp_granularities[]", "word");
    if (vocabulary) upload.set("prompt", `Sales vocabulary: ${vocabulary}`);
    const response = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { authorization: `Bearer ${process.env.GROQ_API_KEY}` }, body: upload, signal: AbortSignal.timeout(90_000) });
    if (!response.ok) { console.error("Groq transcription error", response.status); return NextResponse.json({ error: "Voice transcription failed. You can edit the live captions or type your reply." }, { status: 502 }); }
    const result = await response.json();
    // Groq word timestamps let us separate time spent speaking from longer gaps.
    const timestampedWords = Array.isArray(result.words) ? result.words.filter((word: unknown): word is { start: number; end: number } => {
      if (!word || typeof word !== "object") return false;
      const candidate = word as { start?: unknown; end?: unknown };
      return typeof candidate.start === "number" && typeof candidate.end === "number" && candidate.end >= candidate.start;
    }) : [];
    const pauses = timestampedWords.slice(1).map((word: { start: number }, index: number) => Math.max(0, word.start - timestampedWords[index].end)).filter((gap: number) => gap >= 0.25);
    const utteranceSeconds = timestampedWords.length ? Math.max(0, timestampedWords[timestampedWords.length - 1].end - timestampedWords[0].start) : 0;
    const activeSpeechSeconds = Math.max(0, utteranceSeconds - pauses.reduce((sum: number, gap: number) => sum + gap, 0));
    const averagePauseSeconds = pauses.length ? Math.round(pauses.reduce((sum: number, gap: number) => sum + gap, 0) / pauses.length * 10) / 10 : null;
    const speakingWpm = activeSpeechSeconds > 0 ? Math.round(timestampedWords.length / activeSpeechSeconds * 60) : null;
    return NextResponse.json({ transcript: typeof result.text === "string" ? result.text : "", cadence: timestampedWords.length ? { speakingWpm, averagePauseSeconds, pauseCount: pauses.length, measuredWords: timestampedWords.length } : null });
  } catch (error) { console.error("Transcription request failed", error instanceof Error ? error.message : "unknown"); return NextResponse.json({ error: "Voice transcription is temporarily unavailable." }, { status: 503 }); }
}
