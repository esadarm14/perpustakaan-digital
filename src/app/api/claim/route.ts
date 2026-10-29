import { NextResponse } from "next/server";
import { requireAuth, rejectDemoWrite } from "@/lib/server/auth";
import { createServerSupabase } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const { auth, response } = await requireAuth(["admin", "librarian", "member"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const demoErr = rejectDemoWrite(auth); if (demoErr) return demoErr;
  const { member_code } = await req.json();
  if (!/^AG-\d{4}$/.test(String(member_code ?? ""))) return NextResponse.json({ error: "Format kode harus AG-xxxx." }, { status: 400 });
  const sb = createServerSupabase()!;
  const { data: target } = await sb.from("profiles").select("id,user_id,school_id").eq("member_code", member_code).single();
  if (!target) return NextResponse.json({ error: "Kode anggota tidak ditemukan." }, { status: 404 });
  if (target.user_id) return NextResponse.json({ error: "Kode ini sudah ditautkan ke akun lain." }, { status: 409 });
  if (target.school_id !== auth.schoolId) return NextResponse.json({ error: "Kode ini milik sekolah lain." }, { status: 403 });
  const { error } = await sb.from("profiles").update({ user_id: auth.userId }).eq("id", target.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, member_code });
}
