import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to save this session." }, { status: 401 });
  let admin: ReturnType<typeof createAdminClient>;
  try { admin = createAdminClient(); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Session saving is not configured." }, { status: 503 }); }
  const body = await request.json().catch(() => null);
  if (typeof body?.sessionId !== "string") return NextResponse.json({ error: "Session ID is required." }, { status: 400 });
  const { error } = await admin.from("sessions").update({ status: "abandoned", outcome: "ended_early", finished_at: new Date().toISOString() }).eq("id", body.sessionId).eq("user_id", user.id).eq("status", "in_progress");
  if (error) return NextResponse.json({ error: "The session could not be saved." }, { status: 500 });
  const { data: session } = await admin.from("sessions").select("script_id").eq("id", body.sessionId).eq("user_id", user.id).single();
  if (session) {
    const { count } = await admin.from("sessions").select("id", { count: "exact", head: true }).eq("script_id", session.script_id).eq("status", "in_progress");
    if (!count) { const { error: clearError } = await admin.from("scripts").update({ extracted_text: "" }).eq("id", session.script_id).eq("user_id", user.id); if (clearError) console.error("Completed-script cleanup failed", clearError.message); }
  }
  return NextResponse.json({ saved: true });
}
