import { NextResponse } from "next/server";
import { requireAuth, rejectDemoWrite } from "@/lib/server/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { DEMO_BOOKS } from "@/lib/data";

// GET: katalog per sekolah. Anggota boleh baca katalog sekolahnya sendiri.
export async function GET() {
  const { auth, response } = await requireAuth(["admin", "librarian", "member"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (auth.demo) return NextResponse.json({ books: DEMO_BOOKS, demo: true });
  const sb = createServerSupabase()!; const { data, error } = await sb.from("books").select("*").eq("school_id", auth.schoolId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ books: data });
}
// POST: hanya admin & pustakawan. DELETE: hanya admin (lihat route hapus di bawah via ?method).
export async function POST(req: Request) {
  const { auth, response } = await requireAuth(["admin", "librarian"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const demoErr = rejectDemoWrite(auth); if (demoErr) return demoErr;
  const body = await req.json(); const sb = createServerSupabase()!;
  const { data, error } = await sb.from("books").insert({ ...body, school_id: auth.schoolId }).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ book: data }, { status: 201 });
}
export async function DELETE(req: Request) {
  const { auth, response } = await requireAuth(["admin"]); // pustakawan DITOLAK di server
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const demoErr = rejectDemoWrite(auth); if (demoErr) return demoErr;
  const id = new URL(req.url).searchParams.get("id"); const sb = createServerSupabase()!;
  const { error } = await sb.from("books").delete().eq("id", id).eq("school_id", auth.schoolId);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
