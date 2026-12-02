import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { askCoach } from "@/lib/llm/roleplay";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to use the coach." }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body.sessionId !== "string" || !Number.isInteger(body.round) || typeof body.question !== "string" || !body.question.trim() || body.question.length > 2000) return NextResponse.json({ error: "Enter a question of up to 2,000 characters." }, { status: 400 });
  try {
    const admin = createAdminClient();
    const { data: session } = await admin.from("sessions").select("script_id, transcript, practice_role, custom_role, generated_script, practice_context").eq("id", body.sessionId).eq("user_id", user.id).single();
    if (!session) return NextResponse.json({ error: "Session not found." }, { status: 404 });
    const { data: script } = await supabase.from("scripts").select("extracted_text").eq("id", session.script_id).eq("user_id", user.id).single();
    if (!script) return NextResponse.json({ error: "The session script is unavailable." }, { status: 404 });
    const transcript = Array.isArray(session.transcript) ? session.transcript as Array<{ type: string; round?: number; text?: string }> : [];
    const context = transcript.filter(t => t.round === body.round || (t.type === "prospect" && t.round === Number(body.round) + 1)).map(t => `${t.type}: ${t.text ?? ""}`).join("\n").slice(0, 9000);
    const answer = await askCoach(script.extracted_text, context, body.question.trim(), session.practice_role, session.custom_role, session.generated_script, session.practice_context);
    if (!answer) throw new Error("The coach returned an empty answer.");
    return NextResponse.json({ answer });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "The coach could not answer." }, { status: 503 }); }
}
