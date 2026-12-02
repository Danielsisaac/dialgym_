import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PracticeSession from "@/components/PracticeSession";

export default async function PracticeSessionPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data } = await supabase.from("sessions").select("id").eq("id", sessionId).eq("user_id", user.id).maybeSingle();
  if (!data) notFound();
  return <PracticeSession sessionId={sessionId} />;
}
