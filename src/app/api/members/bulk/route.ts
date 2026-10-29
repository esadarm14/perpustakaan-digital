import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { requireAuth, rejectDemoWrite } from "@/lib/server/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { deriveUsernameBase, uniqueUsername, syntheticEmail } from "@/lib/username";

// POST /api/members/bulk — hanya Admin. Impor massal siswa beserta akses
// loginnya. Body: { students: [{ full_name, class_name }] }.
// Untuk tiap siswa: profil member (kode AG-xxxx berikutnya yang belum
// dipakai, melewati AG-9001 milik admin), username turunan dari nama
// (unik per sekolah), kata sandi acak, akun auth lewat Supabase Admin API
// (service-role, server saja) dengan email sintetis internal, lalu tautan
// user_id. Kata sandi TIDAK PERNAH disimpan di tabel/log — ia hanya
// dikembalikan sekali dalam respons ini kepada admin yang memanggil,
// agar admin dapat mengunduhnya sebagai CSV distribusi dan menyimpannya
// privat. Bila satu baris gagal, baris lain tetap diproses dan kegagalan
// dilaporkan per baris; tidak ada profil setengah jadi yang dibiarkan
// tanpa laporan (profil + akun auth di-rollback bila penautan gagal).
function randomPassword(): string {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  for (;;) {
    const buf = randomBytes(12);
    let out = "";
    for (const b of buf) out += chars[b % chars.length];
    const pw = out.slice(0, 10);
    if (/[a-zA-Z]/.test(pw) && /[0-9]/.test(pw)) return pw;
  }
}

function nextCode(used: Set<string>): string | null {
  for (let n = 1; n <= 9999; n++) {
    const candidate = `AG-${String(n).padStart(4, "0")}`;
    if (candidate === "AG-9001") continue; // kode admin pertama, jangan dipakai siswa
    if (!used.has(candidate)) return candidate;
  }
  return null;
}

export async function POST(req: Request) {
  const { auth, response } = await requireAuth(["admin"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const demoErr = rejectDemoWrite(auth); if (demoErr) return demoErr;
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 }); }
  const students = (body as Record<string, unknown>)?.students;
  if (!Array.isArray(students) || students.length === 0 || students.length > 500) {
    return NextResponse.json({ error: "students harus berupa daftar 1–500 siswa." }, { status: 400 });
  }
  const adminSb = createAdminSupabase();
  if (!adminSb) {
    return NextResponse.json({ error: "Service-role Supabase belum dikonfigurasi di server, sehingga akun login tidak bisa dibuat. Tidak ada siswa yang diimpor." }, { status: 503 });
  }
  const sb = createServerSupabase()!;
  const { data: existing, error: listErr } = await sb.from("profiles")
    .select("member_code,username,full_name").eq("school_id", auth.schoolId);
  if (listErr) {
    if ((listErr as { code?: string }).code === "42703") {
      return NextResponse.json({ error: "Kolom username belum ada di database. Jalankan dulu migration 003_username.sql di SQL Editor Supabase, lalu ulangi." }, { status: 503 });
    }
    return NextResponse.json({ error: listErr.message }, { status: 500 });
  }
  const usedCodes = new Set((existing ?? []).map((r) => r.member_code));
  const usedUsernames = new Set((existing ?? []).map((r) => r.username).filter(Boolean) as string[]);
  const existingNames = new Set((existing ?? []).map((r) => String(r.full_name).trim().toLowerCase()));
  const results: Record<string, unknown>[] = [];
  for (const raw of students) {
    const full_name = String((raw as Record<string, unknown>)?.full_name ?? "").trim();
    const class_name = String((raw as Record<string, unknown>)?.class_name ?? "").trim();
    if (!full_name) { results.push({ full_name: "", class_name, ok: false, error: "Nama lengkap kosong." }); continue; }
    if (existingNames.has(full_name.toLowerCase())) {
      results.push({ full_name, class_name, ok: false, error: "Nama sudah terdaftar di sekolah ini." }); continue;
    }
    const member_code = nextCode(usedCodes);
    if (!member_code) { results.push({ full_name, class_name, ok: false, error: "Tidak ada kode AG-xxxx kosong yang tersisa." }); continue; }
    const username = uniqueUsername(deriveUsernameBase(full_name), usedUsernames);
    const password = randomPassword();
    const { data: profile, error: insErr } = await sb.from("profiles").insert({
      school_id: auth.schoolId, user_id: null, role: "member", member_code, full_name, class_name, username,
    }).select().single();
    if (insErr) {
      if ((insErr as { code?: string }).code === "42703") {
        return NextResponse.json({ error: "Kolom username belum ada di database. Jalankan dulu migration 003_username.sql, lalu ulangi.", results }, { status: 503 });
      }
      results.push({ full_name, class_name, ok: false, error: insErr.message }); continue;
    }
    usedCodes.add(member_code); usedUsernames.add(username); existingNames.add(full_name.toLowerCase());
    const { data: authUser, error: authErr } = await adminSb.auth.admin.createUser({
      email: syntheticEmail(username), password, email_confirm: true,
      user_metadata: { full_name, school_id: auth.schoolId, member_code },
    });
    if (authErr || !authUser?.user) {
      await sb.from("profiles").delete().eq("id", profile.id);
      usedCodes.delete(member_code); usedUsernames.delete(username); existingNames.delete(full_name.toLowerCase());
      results.push({ full_name, class_name, ok: false, error: authErr?.message ?? "Gagal membuat akun login." }); continue;
    }
    const { error: linkErr } = await sb.from("profiles").update({ user_id: authUser.user.id }).eq("id", profile.id);
    if (linkErr) {
      await adminSb.auth.admin.deleteUser(authUser.user.id);
      await sb.from("profiles").delete().eq("id", profile.id);
      usedCodes.delete(member_code); usedUsernames.delete(username); existingNames.delete(full_name.toLowerCase());
      results.push({ full_name, class_name, ok: false, error: `Gagal menautkan akun: ${linkErr.message}` }); continue;
    }
    results.push({ full_name, class_name, member_code, username, password, ok: true });
  }
  const okCount = results.filter((r) => r.ok).length;
  return NextResponse.json({ results, success: okCount, failed: results.length - okCount }, { status: 201 });
}
