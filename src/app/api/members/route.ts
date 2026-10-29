import { NextResponse } from "next/server";
import { requireAuth, rejectDemoWrite } from "@/lib/server/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { DEMO_MEMBERS } from "@/lib/data";
import type { Role } from "@/lib/types";

const CODE_RE = /^AG-\d{4}$/;
const VALID_ROLES: Role[] = ["admin", "librarian", "member"];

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

// POST — hanya Admin. Membuat profil baru TANPA akun auth:
// user_id dibuat null. Pemilik profil baru harus membuat akun login
// sendiri, lalu menautkannya lewat klaim AG-xxxx — dengan batasan
// penting: rute /api/claim saat ini mensyaratkan pemanggil sudah punya
// profil (requireAuth), sehingga pengguna yang belum punya profil sama
// sekali belum bisa menautkan sendiri lewat klaim; penautan semacam itu
// masih harus dilakukan langsung di database/dasbor Supabase oleh admin.
// Logika klaim sengaja tidak diubah di sini karena itu menyangkut
// keamanan penautan identitas.
export async function POST(req: Request) {
  const { auth, response } = await requireAuth(["admin"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const demoErr = rejectDemoWrite(auth); if (demoErr) return demoErr;
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 }); }
  const b = (body ?? {}) as Record<string, unknown>;
  const full_name = String(b.full_name ?? "").trim();
  if (!full_name) return NextResponse.json({ error: "Nama lengkap wajib diisi." }, { status: 400 });
  // Peran tidak valid harus ditolak, bukan diam-diam diubah ke default.
  if (b.role !== undefined && b.role !== null && b.role !== "" && !(VALID_ROLES as string[]).includes(String(b.role))) {
    return NextResponse.json({ error: "Peran tidak valid. Pilih admin, librarian, atau member." }, { status: 400 });
  }
  const role: Role = (VALID_ROLES as string[]).includes(String(b.role)) ? (b.role as Role) : "member";
  const class_name = typeof b.class_name === "string" ? b.class_name.trim() : "";
  const requestedCode = typeof b.member_code === "string" ? b.member_code.trim().toUpperCase() : "";
  if (requestedCode && !CODE_RE.test(requestedCode)) {
    return NextResponse.json({ error: "Format kode anggota harus AG-xxxx (contoh: AG-0001)." }, { status: 400 });
  }
  const sb = createServerSupabase()!;
  let member_code = requestedCode;
  if (!member_code) {
    const { data: existing, error: listErr } = await sb.from("profiles").select("member_code").eq("school_id", auth.schoolId);
    if (listErr) return NextResponse.json({ error: listErr.message }, { status: 500 });
    const used = new Set((existing ?? []).map((r) => r.member_code));
    for (let n = 1; n <= 9999; n++) {
      const candidate = `AG-${String(n).padStart(4, "0")}`;
      if (!used.has(candidate)) { member_code = candidate; break; }
    }
    if (!member_code) return NextResponse.json({ error: "Tidak ada kode AG-xxxx kosong yang tersisa di sekolah ini." }, { status: 409 });
  }
  const { data, error } = await sb.from("profiles").insert({
    school_id: auth.schoolId, user_id: null, role, member_code, full_name, class_name,
  }).select().single();
  if (error) {
    if ((error as { code?: string }).code === "23505") {
      return NextResponse.json({ error: `Kode ${member_code} sudah dipakai di sekolah ini.` }, { status: 409 });
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ member: data }, { status: 201 });
}
