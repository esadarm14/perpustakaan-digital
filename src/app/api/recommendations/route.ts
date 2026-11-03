import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/server/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { computeRecommendations } from "@/lib/server/recommendations";
import { DEMO_BOOKS, DEMO_LOANS, DEMO_MEMBERS } from "@/lib/data";

export async function GET() {
  const { auth, response } = await requireAuth(["admin", "librarian", "member"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (auth.demo) return NextResponse.json({ recommendations: computeRecommendations(DEMO_MEMBERS[0], DEMO_BOOKS, DEMO_LOANS, DEMO_MEMBERS), demo: true });
  const sb = (await createServerSupabase())!;
  const [{ data: profile }, { data: books }, { data: loans }, { data: members }] = await Promise.all([
    sb.from("profiles").select("*").eq("id", auth.profileId!).single(),
    sb.from("books").select("*").eq("school_id", auth.schoolId),
    sb.from("loans").select("*").eq("school_id", auth.schoolId),
    sb.from("profiles").select("*").eq("school_id", auth.schoolId),
  ]);
  if (!profile) return NextResponse.json({ error: "Profil tidak ditemukan" }, { status: 404 });
  return NextResponse.json({ recommendations: computeRecommendations(profile as never, (books ?? []) as never, (loans ?? []) as never, (members ?? []) as never) });
}
