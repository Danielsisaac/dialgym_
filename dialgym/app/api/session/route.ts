import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { callerMoods, moodDelivery, startRoleplay, type CallerMood } from "@/lib/llm/roleplay";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in before starting practice." }, { status: 401 });
  const { data: profile, error: profileError } = await supabase.from("profiles").select("practice_role, custom_role").eq("id", user.id).single();
  if (profileError || !profile) return NextResponse.json({ error: "Your practice role could not be loaded. Apply the latest Supabase schema." }, { status: 500 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body.scriptName !== "string" || typeof body.scriptText !== "string" || !body.scriptText.trim() || body.scriptText.length > 150_000 || body.consent !== true) return NextResponse.json({ error: "Provide a practice script and confirm the AI processing disclosure." }, { status: 400 });
  const difficulty = ["warmup", "standard", "tough"].includes(body.difficulty) ? body.difficulty : "standard";
  const generatedScript = body.generatedScript === true;
  const rawContext = body.practiceContext;
  const practiceContext: { product: string; audience: string; goal: string } | undefined = generatedScript && rawContext && [rawContext.product, rawContext.audience, rawContext.goal].every((value: unknown) => typeof value === "string" && value.trim().length > 0 && value.length <= 240)
    ? { product: rawContext.product.trim(), audience: rawContext.audience.trim(), goal: rawContext.goal.trim() }
    : undefined;
  if (generatedScript && !practiceContext) return NextResponse.json({ error: "The generated sample context is missing. Generate it again before starting practice." }, { status: 400 });
  const selectedStyle = typeof body.callerStyle === "string" ? body.callerStyle : "mixed";
  if (selectedStyle !== "mixed" && !callerMoods.includes(selectedStyle as CallerMood)) return NextResponse.json({ error: "Choose a valid caller style." }, { status: 400 });
  const openingMood = selectedStyle === "mixed" ? callerMoods[Math.floor(Math.random() * callerMoods.length)] : selectedStyle as CallerMood;
  try {
    const opening = await startRoleplay(body.scriptText, difficulty, openingMood, profile.practice_role, profile.custom_role, generatedScript, practiceContext);
    const admin = createAdminClient();
    const { data: script, error: scriptError } = await supabase.from("scripts").insert({ user_id: user.id, storage_path: null, original_filename: body.scriptName.slice(0, 120), extracted_text: body.scriptText }).select("id").single();
    if (scriptError || !script) {
      console.error("Session script insert failed", scriptError?.message);
      return NextResponse.json({ error: "The session could not be saved. Apply the retention SQL migration and try again." }, { status: 500 });
    }
    const { data: session, error } = await admin.from("sessions").insert({ user_id: user.id, script_id: script.id, difficulty, practice_role: profile.practice_role, custom_role: profile.custom_role, generated_script: generatedScript, practice_context: practiceContext ?? {}, objections: [], transfer_checks: opening.transferChecks, transcript: [{ type: "prospect", round: 1, text: opening.prospectReply, mood: openingMood, deliveryCue: moodDelivery[openingMood], at: new Date().toISOString() }], rounds_completed: 0, score_summary: {} }).select("id").single();
    if (error || !session) {
      console.error("Session insert failed", error?.message);
      await supabase.from("scripts").delete().eq("id", script.id).eq("user_id", user.id);
      return NextResponse.json({ error: "The session could not be saved. Apply the latest Supabase schema and try again." }, { status: 500 });
    }
    // Keep the newest 20 sessions per trainee. This also cleans up legacy
    // sessions after the one-time retention migration has run.
    const { data: history, error: historyError } = await admin.from("sessions").select("id").eq("user_id", user.id).order("created_at", { ascending: false }).order("id", { ascending: false }).range(0, 1000);
    if (historyError) console.error("Session retention lookup failed", historyError.message);
    else if ((history?.length ?? 0) > 20) {
      const excessIds = history!.slice(20).map(item => item.id);
      const { error: pruneError } = await admin.from("sessions").delete().eq("user_id", user.id).in("id", excessIds);
      if (pruneError) console.error("Session retention cleanup failed", pruneError.message);
    }
    return NextResponse.json({ sessionId: session.id, opening: opening.prospectReply });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "The AI could not start this session." }, { status: 503 });
  }
}
