import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { callerMoods, type CallerMood } from "@/lib/llm/roleplay";

function voiceForSession(sessionId: string) {
  const configured = process.env.ELEVENLABS_VOICE_IDS ?? process.env.ELEVENLABS_VOICE_ID ?? "";
  const voices = configured.split(/[\s,;]+/).map(voice => voice.trim()).filter(Boolean);
  if (!voices.length) return null;
  // Keep one consistent prospect voice for a session while varying between sessions.
  let hash = 2166136261;
  for (const char of sessionId) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return voices[(hash >>> 0) % voices.length];
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to play the prospect's voice." }, { status: 401 });
  if (!process.env.ELEVENLABS_API_KEY) return NextResponse.json({ error: "Prospect voice is not configured. Add ELEVENLABS_API_KEY and ELEVENLABS_VOICE_IDS to the server environment." }, { status: 503 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body.sessionId !== "string" || !Number.isInteger(body.round) || body.round < 1 || body.round > 11) return NextResponse.json({ error: "A valid session and prospect turn are required." }, { status: 400 });
  const voiceId = voiceForSession(body.sessionId);
  if (!voiceId) return NextResponse.json({ error: "Prospect voice is not configured. Add ELEVENLABS_VOICE_IDS to the server environment." }, { status: 503 });
  try {
    const admin = createAdminClient();
    const { data: session } = await admin.from("sessions").select("transcript").eq("id", body.sessionId).eq("user_id", user.id).single();
    if (!session) return NextResponse.json({ error: "Session not found." }, { status: 404 });
    const transcript = Array.isArray(session.transcript) ? session.transcript as Array<{ type?: string; round?: number; text?: string; mood?: string }> : [];
    const prospect = transcript.find(turn => turn.type === "prospect" && turn.round === body.round);
    if (!prospect?.text) return NextResponse.json({ error: "That prospect turn is not available." }, { status: 404 });

    const mood = callerMoods.includes(prospect.mood as CallerMood) ? prospect.mood as CallerMood : "calm";
    const voiceSettings: Record<CallerMood, { stability: number; similarity_boost: number; style: number }> = {
      calm: { stability: 0.72, similarity_boost: 0.75, style: 0.15 },
      upbeat: { stability: 0.38, similarity_boost: 0.75, style: 0.75 },
      distracted: { stability: 0.35, similarity_boost: 0.75, style: 0.45 },
      skeptical: { stability: 0.68, similarity_boost: 0.75, style: 0.3 },
      frustrated: { stability: 0.3, similarity_boost: 0.75, style: 0.55 },
    };
    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY, "content-type": "application/json", accept: "audio/mpeg" },
      body: JSON.stringify({ text: prospect.text.slice(0, 3000), model_id: "eleven_flash_v2_5", voice_settings: voiceSettings[mood] }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
      const rawError = await response.text();
      let providerDetail = "";
      try {
        const parsed = JSON.parse(rawError) as { detail?: unknown; message?: unknown; error?: unknown };
        const detail = parsed.detail;
        if (typeof detail === "string") providerDetail = detail;
        else if (detail && typeof detail === "object" && "message" in detail && typeof detail.message === "string") providerDetail = detail.message;
        else if (Array.isArray(detail)) providerDetail = detail.map(item => item && typeof item === "object" && "msg" in item && typeof item.msg === "string" ? item.msg : "").filter(Boolean).join("; ");
        else if (typeof parsed.message === "string") providerDetail = parsed.message;
        else if (typeof parsed.error === "string") providerDetail = parsed.error;
      } catch { /* Do not return unstructured provider response bodies to the browser. */ }
      providerDetail = providerDetail.replaceAll(process.env.ELEVENLABS_API_KEY, "[redacted]").replaceAll(voiceId, "[voice ID]").replace(/[\r\n\t]+/g, " ").slice(0, 240);
      console.error("ElevenLabs speech error", response.status, providerDetail || "no provider detail");
      const reason = response.status === 401 || response.status === 403
        ? "Check that ELEVENLABS_API_KEY is valid and has text-to-speech access."
        : response.status === 402
          ? "Check that your ElevenLabs account has API access or available balance."
          : response.status === 404 || response.status === 422
            ? "Check that the selected voice ID is available to your API account."
            : response.status === 429
              ? "ElevenLabs rate limit reached; wait a moment and retry."
              : "Check the API key, voice ID access, and request details.";
      return NextResponse.json({ error: `ElevenLabs request failed (HTTP ${response.status}). ${reason}${providerDetail ? ` Details: ${providerDetail}` : ""}` }, { status: 502 });
    }
    return new Response(response.body, { headers: { "content-type": "audio/mpeg", "cache-control": "private, no-store", "x-content-type-options": "nosniff" } });
  } catch (error) {
    console.error("Prospect voice request failed", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "Prospect voice is temporarily unavailable." }, { status: 503 });
  }
}
