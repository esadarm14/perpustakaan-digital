import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { logActivity } from "@/lib/server/activity";
import { deriveUsernameBase, uniqueUsername, syntheticEmail, namesMatch } from "@/lib/username";

// POST /api/activate — aktivasi akun siswa mandiri (first-login
// self-service). Publik: TANPA login, karena siswa yang mengaktifkan
// memang belum punya akun.
//
// Alur: admin meng-upload data siswa sebagai profil (user_id null) dengan
// kode AG-xxxx. Siswa membuka /aktivasi, memilih sekolah, mengisi nama
// lengkap + NISN + kata sandi pilihannya sendiri. Sistem memverifikasi
// nama + NISN cocok dengan profil yang belum tertaut, lalu membuatkan
// username (turunan nama, unik per sekolah) dan akun auth, lalu
// menautkan user_id ke profil itu.
//
// KEAMANAN:
// - Verifikasi DUA faktor: nama lengkap (normalisasi, tanpa diakritik)
//   DAN NISN persis. NISN mencegah orang iseng mengklaim data siswa lain
//   hanya dengan menebak nama — nama saja tidak cukup.
// - Tidak pernah membuat akun untuk profil yang sudah tertaut
//   (user_id not null) — dicek eksplisit, lalu update bersyarat
//   .is("user_id", null) untuk melindungi dari balapan.
// - Kata sandi milik siswa: TIDAK PERNAH disimpan di tabel, log, atau
//   respons — hanya dikirim ke Supabase Auth (ter-hash di sana).
// - Email sintetis internal tidak pernah ditampilkan ke pengguna.
// - Username unik per sekolah via uniqueUsername (angka 2, 3, … bila
//   bentrok).
export async function POST(req: Request) {
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 }); }
  const b = (body ?? {}) as Record<string, unknown>;
  const school_id = String(b.school_id ?? "").trim();
  const full_name = String(b.full_name ?? "").trim();
  const nisn = String(b.nisn ?? "").trim();
  const password = String(b.password ?? "");
  if (!school_id) return NextResponse.json({ error: "Sekolah wajib dipilih." }, { status: 400 });
  if (!full_name) return NextResponse.json({ error: "Nama lengkap wajib diisi." }, { status: 400 });
  if (!nisn) return NextResponse.json({ error: "NISN wajib diisi." }, { status: 400 });
  if (password.length < 8) return NextResponse.json({ error: "Kata sandi minimal 8 karakter." }, { status: 400 });

  const adminSb = createAdminSupabase();
  if (!adminSb) return NextResponse.json({ error: "Layanan belum dikonfigurasi di server." }, { status: 503 });

  // Kandidat di sekolah ini (select secukupnya; ukuran sekolah kecil).
  const { data: rows, error: fetchErr } = await adminSb
    .from("profiles")
    .select("id,user_id,full_name,nisn,member_code,role")
    .eq("school_id", school_id);
  if (fetchErr) return NextResponse.json({ error: fetchErr.message }, { status: 500 });

  const matches = (rows ?? []).filter(
    (r) => namesMatch(full_name, String(r.full_name ?? "")) && String(r.nisn ?? "").trim() === nisn
  );
  // Data cocok TAPI sudah punya akun → arahkan masuk, jangan buat baru.
  if (matches.some((r) => r.user_id)) {
    return NextResponse.json({ error: "Akun untuk data ini sudah aktif. Silakan masuk dengan username/kata sandi Anda, atau hubungi administrator bila lupa." }, { status: 409 });
  }
  const unlinked = matches.filter((r) => !r.user_id);
  if (unlinked.length === 0) {
    return NextResponse.json({ error: "Data tidak ditemukan. Periksa nama, NISN, dan sekolah — atau hubungi administrator." }, { status: 404 });
  }
  if (unlinked.length > 1) {
    return NextResponse.json({ error: "Ditemukan lebih dari satu data yang cocok. Hubungi administrator." }, { status: 409 });
  }
  const target = unlinked[0];

  // Username unik per sekolah.
  const { data: existing } = await adminSb.from("profiles").select("username").eq("school_id", school_id);
  const taken = new Set((existing ?? []).map((r) => String(r.username ?? "")).filter(Boolean));
  const username = uniqueUsername(deriveUsernameBase(full_name), taken);

  // Buat akun auth (kata sandi hanya hidup di Supabase Auth).
  const { data: authUser, error: authErr } = await adminSb.auth.admin.createUser({
    email: syntheticEmail(username), password, email_confirm: true,
    user_metadata: { full_name, school_id, member_code: target.member_code, role: target.role },
  });
  if (authErr || !authUser?.user) {
    return NextResponse.json({ error: authErr?.message ?? "Gagal membuat akun login." }, { status: 400 });
  }
  // Tautkan bersyarat: hanya bila user_id masih null (anti-balapan).
  const { data: updated, error: linkErr } = await adminSb.from("profiles")
    .update({ user_id: authUser.user.id, username })
    .eq("id", target.id).eq("school_id", school_id).is("user_id", null)
    .select("id");
  if (linkErr || !updated || updated.length === 0) {
    await adminSb.auth.admin.deleteUser(authUser.user.id);
    return NextResponse.json({ error: linkErr?.message ?? "Data ini baru saja diaktifkan pihak lain. Coba masuk." }, { status: 409 });
  }
  // Aktor log ini adalah siswa yang baru mengaktifkan akunnya sendiri
  // (endpoint ini publik/tanpa login). Kata sandi tidak dicatat.
  logActivity({
    schoolId: school_id, actorId: target.id, actorName: target.full_name, actorRole: target.role,
    action: "student.activate", entity: "profiles", entityId: target.id,
    details: `Aktivasi akun mandiri: ${target.full_name} (${username}, ${target.member_code})`,
  });
  return NextResponse.json({ ok: true, full_name: target.full_name, username, member_code: target.member_code }, { status: 201 });
}
