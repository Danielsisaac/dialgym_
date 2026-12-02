import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isPracticeRole } from "@/lib/practice-roles";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to view your settings." }, { status: 401 });
  const { data, error } = await supabase.from("profiles").select("practice_role, custom_role, onboarding_complete, default_difficulty, default_conversation_style").eq("id", user.id).single();
  if (error || !data) return NextResponse.json({ error: "Profile could not be loaded. Apply the latest Supabase schema." }, { status: 500 });
  return NextResponse.json({ profile: data, email: user.email ?? "" });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to update your settings." }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body || !isPracticeRole(body.practiceRole)) return NextResponse.json({ error: "Choose a valid practice role." }, { status: 400 });
  const customRole = body.practiceRole === "other" && typeof body.customRole === "string" ? body.customRole.trim().slice(0, 80) : "";
  if (body.practiceRole === "other" && !customRole) return NextResponse.json({ error: "Describe your role to continue." }, { status: 400 });
  if (!body.defaultDifficulty || !["warmup", "standard", "tough"].includes(body.defaultDifficulty)) return NextResponse.json({ error: "Choose a valid default difficulty." }, { status: 400 });
  if (!body.defaultConversationStyle || !["mixed", "calm", "upbeat", "distracted", "skeptical", "frustrated"].includes(body.defaultConversationStyle)) return NextResponse.json({ error: "Choose a valid starting conversation style." }, { status: 400 });
  try {
    const admin = createAdminClient();
    const { error } = await admin.from("profiles").update({ practice_role: body.practiceRole, custom_role: customRole || null, onboarding_complete: true, default_difficulty: body.defaultDifficulty, default_conversation_style: body.defaultConversationStyle, updated_at: new Date().toISOString() }).eq("id", user.id);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : typeof error === "object" && error && "message" in error ? String(error.message) : "unknown";
    const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
    console.error("Profile update failed", code, message);
    if (/SUPABASE_SECRET_KEY|Session saving is not configured/i.test(message)) {
      return NextResponse.json({ error: "Settings could not be saved because the server-side Supabase secret key is missing. Add SUPABASE_SECRET_KEY to .env.local and restart the app." }, { status: 503 });
    }
    if (code === "42703" || code === "PGRST204" || /column .* does not exist|could not find the .*column/i.test(message)) {
      return NextResponse.json({ error: "Settings could not be saved because the database is missing the latest profile columns. Run the current supabase/schema.sql in the Supabase SQL editor, then try again." }, { status: 503 });
    }
    return NextResponse.json({ error: "Settings could not be saved. Check the app server logs for the Supabase error." }, { status: 500 });
  }
}
