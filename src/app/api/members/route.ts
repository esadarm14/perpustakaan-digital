import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/server/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { DEMO_MEMBERS } from "@/lib/data";

export async function GET() {
  const { auth, response } = await requireAuth(["admin", "librarian", "member"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (auth.demo) return NextResponse.json({ members: auth.role === "member" ? DEMO_MEMBERS.slice(0, 1) : DEMO_MEMBERS, demo: true });
  const sb = createServerSupabase()!;
  if (auth.role === "member") {
    const { data } = await sb.from("profiles").select("*").eq("id", auth.profileId!).single();
    return NextResponse.json({ members: data ? [data] : [] });
  }
  const { data, error } = await sb.from("profiles").select("*").eq("school_id", auth.schoolId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ members: data });
}
