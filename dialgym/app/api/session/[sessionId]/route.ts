import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(_request: NextRequest, context: { params: Promise<{ sessionId: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to view this session." }, { status: 401 });
  const { sessionId } = await context.params;
  const { data: session, error } = await supabase.from("sessions").select("id, script_id, difficulty, practice_role, custom_role, generated_script, transcript, rounds_completed, status, outcome, score_summary, transfer_checks, created_at, updated_at").eq("id", sessionId).eq("user_id", user.id).single();
  if (error || !session) return NextResponse.json({ error: "Session not found." }, { status: 404 });
  const { data: script } = await supabase.from("scripts").select("original_filename").eq("id", session.script_id).eq("user_id", user.id).single();
  return NextResponse.json({ session, scriptName: script?.original_filename ?? "Company script" });
}
