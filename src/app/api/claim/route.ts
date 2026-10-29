import { NextResponse } from "next/server";
import { requireAuth, rejectDemoWrite } from "@/lib/server/auth";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { namesMatch } from "@/lib/username";

// POST /api/claim — menautkan user_id pemanggil ke profil kosong
// (user_id null) berdasarkan kode AG-xxxx + verifikasi nama lengkap.
//
// KEAMANAN (hasil audit 2026-10-29):
// - Operasi tulis memakai service-role (server saja), BUKAN sesi
//   pengguna. Sebelumnya update memakai sesi pengguna dan mengandalkan
//   policy RLS "profiles_claim" — policy itu mengizinkan pengguna yang
//   sudah login mengupdate kolom APA PUN pada baris user_id null
//   (WITH CHECK hanya memeriksa user_id), sehingga penyerang bisa
//   menaikkan role-nya sendiri menjadi admin atau mengklaim profil
//   sekolah lain lewat akses PostgREST langsung (anon key bersifat
//   publik). Policy itu dihapus di migration 006; satu-satunya jalan
//   klaim adalah endpoint ini dengan validasi di bawah.
// - Policy RLS select juga membuat endpoint lama GAGAL untuk siswa:
//   member hanya bisa membaca profil miliknya sendiri, sehingga
//   pencarian kode milik orang lain selalu 404. Dengan service-role,
//   klaim kini benar-benar berfungsi untuk siswa.
// - Anti-pengambilalihan massal: kode AG-xxxx hanya 4 digit sehingga
//   bisa ditebak; karena itu penautan WAJIB disertai nama lengkap yang
//   cocok (normalisasi) dengan nama di profil. Tanpa nama yang cocok,
//   klaim ditolak meskipun kodenya benar.
const CODE_RE = /^AG-\d{4}$/;

export async function POST(req: Request) {
  const { auth, response } = await requireAuth(["admin", "librarian", "member"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const demoErr = rejectDemoWrite(auth); if (demoErr) return demoErr;
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 }); }
  const b = (body ?? {}) as Record<string, unknown>;
  const member_code = String(b.member_code ?? "").trim().toUpperCase();
  const full_name = String(b.full_name ?? "").trim();
  if (!CODE_RE.test(member_code)) return NextResponse.json({ error: "Format kode harus AG-xxxx." }, { status: 400 });
  if (!full_name) return NextResponse.json({ error: "Nama lengkap wajib diisi untuk verifikasi." }, { status: 400 });
  const adminSb = createAdminSupabase();
  if (!adminSb) return NextResponse.json({ error: "Layanan belum dikonfigurasi di server." }, { status: 503 });
  const { data: target, error: fetchErr } = await adminSb
    .from("profiles").select("id,user_id,school_id,full_name").eq("member_code", member_code).single();
  if (fetchErr || !target) return NextResponse.json({ error: "Kode anggota tidak ditemukan." }, { status: 404 });
  if (target.user_id) return NextResponse.json({ error: "Kode ini sudah ditautkan ke akun lain." }, { status: 409 });
  if (target.school_id !== auth.schoolId) return NextResponse.json({ error: "Kode ini milik sekolah lain." }, { status: 403 });
  if (!namesMatch(full_name, String(target.full_name ?? ""))) {
    return NextResponse.json({ error: "Nama tidak cocok dengan data pemilik kode ini. Periksa ejaan nama Anda, atau minta bantuan admin." }, { status: 403 });
  }
  // Update bersyarat: hanya bila user_id masih null (lindungi dari
  // balapan dua klaim bersamaan) dan school_id sesuai.
  const { data: updated, error } = await adminSb.from("profiles")
    .update({ user_id: auth.userId })
    .eq("id", target.id).eq("school_id", auth.schoolId).is("user_id", null)
    .select("id");
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  if (!updated || updated.length === 0) {
    return NextResponse.json({ error: "Kode ini baru saja ditautkan ke akun lain." }, { status: 409 });
  }
  return NextResponse.json({ ok: true, member_code });
}
