import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to view your scripts." }, { status: 401 });
  const { data, error } = await supabase.from("scripts").select("id, original_filename, created_at").eq("user_id", user.id).neq("extracted_text", "").order("created_at", { ascending: false }).limit(20);
  if (error) return NextResponse.json({ error: "Scripts could not be loaded." }, { status: 500 });
  return NextResponse.json({ scripts: data ?? [] });
}
