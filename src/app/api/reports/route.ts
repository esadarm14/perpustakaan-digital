import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/server/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { DEMO_BOOKS, DEMO_LOANS } from "@/lib/data";

export async function GET() {
  const { auth, response } = await requireAuth(["admin", "librarian"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (auth.demo) return NextResponse.json({ totalLoans: DEMO_LOANS.length, late: DEMO_LOANS.filter((l) => l.status === "terlambat").length, totalCopies: DEMO_BOOKS.reduce((s, b) => s + b.copies, 0), demo: true });
  const sb = createServerSupabase()!;
  const { data: loans } = await sb.from("loans").select("status").eq("school_id", auth.schoolId);
  return NextResponse.json({ totalLoans: loans?.length ?? 0, late: loans?.filter((l) => l.status === "terlambat").length ?? 0 });
}
