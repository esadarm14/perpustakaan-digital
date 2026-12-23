import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { requireAuth, rejectDemoWrite } from "@/lib/server/auth";
import { logActivity } from "@/lib/server/activity";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { deriveUsernameBase, uniqueUsername, syntheticEmail } from "@/lib/username";
import { isValidNisn, normalizeNisn } from "@/lib/server/nisn-login.mjs";

// SISWA (role member) TIDAK dibuatkan akun login di sini: mereka masuk
// dengan NISN + kata sandi awal sekolah, dan akunnya dibuat otomatis saat
// login pertama (/api/auth/nisn-login). Karena itu NISN wajib untuk siswa.
// Guru-admin tetap dibuatkan username + kata sandi acak seperti sebelumnya.

// POST /api/members/bulk — hanya Admin. Impor massal anggota beserta
// akses loginnya. Body: { students: [{ full_name, class_name, role?,
// nisn?, birth_date?, gender?, parent_name? }] }.
// - role per baris: "member" (siswa, default), "librarian" (guru sebagai
//   pustakawan; kelas dikosongkan) atau "admin" (guru yang dijadikan
//   admin). Hanya Admin yang sudah login yang boleh memanggil
//   endpoint ini, jadi peran admin per baris hanya bisa dibuat oleh
//   admin yang sah — peran tidak pernah diambil dari pengguna biasa.
// - Untuk tiap baris: profil (kode AG-xxxx berikutnya yang belum dipakai,
//   melewati AG-9001 milik admin pertama), username turunan dari nama
//   (unik per sekolah), kata sandi acak, akun auth lewat Supabase Admin
//   API (service-role, server saja) dengan email sintetis internal, lalu
//   tautan user_id. Kata sandi TIDAK PERNAH disimpan di tabel/log — ia
//   hanya dikembalikan sekali dalam respons ini kepada admin yang
//   memanggil, agar admin dapat mengunduhnya sebagai CSV distribusi dan
//   menyimpannya privat.
// - Kolom detail (nisn, birth_date, gender, parent_name) hanya dibaca
//   pemilik profil sendiri dan staf lewat kebijakan RLS profiles_self
//   yang sudah ada. Status penerima MBG dan posisi dari file sumber
//   SENGAJA TIDAK disimpan — tidak ada kolom untuk keduanya.
// - Bila satu baris gagal, baris lain tetap diproses dan kegagalan
//   dilaporkan per baris; profil + akun auth yang setengah jadi
//   di-rollback. Bila kolom detail belum ada (migration 004 belum
//   dijalankan), kembalikan 503 dengan pesan migrasi 004.
// - Masa berlaku kartu (card_valid_until, migration 005): siswa baru
//   otomatis diisi hingga 31 Desember tahun kelulusannya
//   (tahun_berjalan + (7 - angka_kelas)); guru/admin dibiarkan null.
//   Bila migration 005 belum dijalankan, impor TETAP JALAN tanpa mengisi
//   masa berlaku (kolom pelengkap, bukan prasyarat).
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
    if (candidate === "AG-9001") continue; // kode admin pertama, jangan dipakai ulang
    if (!used.has(candidate)) return candidate;
  }
  return null;
}

function cleanStr(v: unknown): string {
  return String(v ?? "").trim();
}

function cleanDate(v: unknown): string | null {
  const s = cleanStr(v);
  if (!s) return null;
  // Terima YYYY-MM-DD; bentuk DD-MM-YYYY / DD/MM/YYYY dinormalisasi.
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (iso) return s;
  const dmy = /^(\d{2})[-/](\d{2})[-/](\d{4})$/.exec(s);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  return null;
}

// Angka Romawi kelas siswa -> angka (untuk hitung masa berlaku kartu).
const ROMAN_CLASS: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6 };

// Masa berlaku kartu siswa: berlaku hingga 31 Desember tahun kelulusan
// SD-nya, yaitu tahun_berjalan + (7 - angka_kelas).
// Contoh tahun berjalan 2026: I->2032, II->2031, III->2030, IV->2029,
// V->2028, VI->2027.
// KOREKSI atas permintaan awal ("kelas 2 sampai 2033"): angka itu tidak
// konsisten dengan pola kelulusan (kelas I lulus 2032 berarti kelas II
// lulus 2031), sehingga dipakai pola konsisten di atas. Bila pengguna
// bermaksud lain, ia dapat mengoreksi dan admin mengubah manual.
function cardValidUntilForClass(className: string, nowYear: number): string | null {
  const n = ROMAN_CLASS[className.trim().toUpperCase()];
  if (!n) return null;
  return `${nowYear + (7 - n)}-12-31`;
}

export async function POST(req: Request) {
  const { auth, response } = await requireAuth(["admin"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const demoErr = rejectDemoWrite(auth); if (demoErr) return demoErr;
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 }); }
  const students = (body as Record<string, unknown>)?.students;
  if (!Array.isArray(students) || students.length === 0 || students.length > 500) {
    return NextResponse.json({ error: "students harus berupa daftar 1–500 baris." }, { status: 400 });
  }
  const adminSb = createAdminSupabase();
  if (!adminSb) {
    return NextResponse.json({ error: "Service-role Supabase belum dikonfigurasi di server, sehingga akun login tidak bisa dibuat. Tidak ada baris yang diimpor." }, { status: 503 });
  }
  const sb = (await createServerSupabase())!;
  const { data: existing, error: listErr } = await sb.from("profiles")
    .select("member_code,username,full_name,nisn,role").eq("school_id", auth.schoolId);
  if (listErr) {
    if ((listErr as { code?: string }).code === "42703") {
      return NextResponse.json({ error: "Kolom username belum ada di database. Jalankan dulu migration 003_username.sql di SQL Editor Supabase, lalu ulangi." }, { status: 503 });
    }
    return NextResponse.json({ error: listErr.message }, { status: 500 });
  }
  const usedCodes = new Set((existing ?? []).map((r) => r.member_code));
  const usedUsernames = new Set((existing ?? []).map((r) => r.username).filter(Boolean) as string[]);
  const existingNames = new Set((existing ?? []).map((r) => String(r.full_name).trim().toLowerCase()));
  const usedNisn = new Set((existing ?? []).filter((r) => r.role === "member" && r.nisn).map((r) => String(r.nisn)));
  // Kolom card_valid_until bersifat pelengkap (migration 005). Bila belum
  // ada, impor TETAP JALAN tanpa mengisi masa berlaku (bukan 503 seperti
  // kolom 003/004 yang prasyarat). Deteksi lewat select kolomnya: Postgres
  // mengembalikan 42703 bila kolom tidak ada, walau tabelnya kosong.
  let hasValidityCol = true;
  const { error: validityColErr } = await sb.from("profiles").select("card_valid_until").limit(1);
  if (validityColErr && (validityColErr as { code?: string }).code === "42703") hasValidityCol = false;
  const nowYear = new Date().getFullYear();
  const results: Record<string, unknown>[] = [];
  for (const raw of students) {
    const row = (raw ?? {}) as Record<string, unknown>;
    const full_name = cleanStr(row.full_name);
    const roleRaw = cleanStr(row.role) || "member";
    // "librarian" = guru sebagai pustakawan (pilihan bawaan untuk guru);
    // "admin" tetap diterima untuk kompatibilitas.
    const role = roleRaw === "admin" ? "admin" : roleRaw === "librarian" ? "librarian" : roleRaw === "member" ? "member" : null;
    // Kelas hanya untuk siswa; guru tidak punya kelas.
    const class_name = role === "member" ? cleanStr(row.class_name) : "";
    if (!full_name) { results.push({ full_name: "", class_name, role: roleRaw, ok: false, error: "Nama lengkap kosong." }); continue; }
    if (!role) { results.push({ full_name, class_name, role: roleRaw, ok: false, error: "Peran tidak valid (hanya member, librarian, atau admin)." }); continue; }
    if (role === "member" && !class_name) { results.push({ full_name, class_name, role, ok: false, error: "Kelas wajib diisi untuk siswa." }); continue; }
    if (existingNames.has(full_name.toLowerCase())) {
      results.push({ full_name, class_name, role, ok: false, error: "Nama sudah terdaftar di sekolah ini." }); continue;
    }
    const nisn = role === "member" ? normalizeNisn(row.nisn) : (cleanStr(row.nisn) || null);
    if (role === "member") {
      if (!nisn) { results.push({ full_name, class_name, role, ok: false, error: "NISN wajib diisi untuk siswa." }); continue; }
      if (!isValidNisn(nisn)) { results.push({ full_name, class_name, role, ok: false, error: "NISN hanya boleh berisi angka." }); continue; }
      if (usedNisn.has(nisn)) { results.push({ full_name, class_name, role, ok: false, error: `NISN ${nisn} sudah dipakai siswa lain.` }); continue; }
    }
    const birth_date = cleanDate(row.birth_date);
    if (row.birth_date && !birth_date) { results.push({ full_name, class_name, role, ok: false, error: "Format tanggal lahir tidak valid (pakai YYYY-MM-DD)." }); continue; }
    const genderRaw = cleanStr(row.gender);
    const gender = genderRaw === "" ? null : ["Laki-laki", "Perempuan"].includes(genderRaw) ? genderRaw : null;
    if (row.gender && !gender) { results.push({ full_name, class_name, role, ok: false, error: "Jenis kelamin tidak valid (Laki-laki atau Perempuan)." }); continue; }
    const parent_name = cleanStr(row.parent_name) || null;
    // Siswa: kode anggota = NISN. Guru: AG-xxxx (NIK tidak dipakai).
    const member_code = role === "member" ? (nisn as string) : nextCode(usedCodes);
    if (!member_code) { results.push({ full_name, class_name, role, ok: false, error: "Tidak ada kode AG-xxxx kosong yang tersisa." }); continue; }
    const username = uniqueUsername(deriveUsernameBase(full_name), usedUsernames);
    const password = randomPassword();
    // Siswa baru otomatis mendapat masa berlaku kartu hingga 31 Desember
    // tahun kelulusannya (bila kolomnya sudah ada). Guru/admin tanpa
    // kelas dibiarkan null = tidak ada masa berlaku.
    const card_valid_until = role === "member" && hasValidityCol
      ? cardValidUntilForClass(class_name, nowYear)
      : null;
    const { data: profile, error: insErr } = await sb.from("profiles").insert({
      school_id: auth.schoolId, user_id: null, role, member_code, full_name, class_name: class_name || null, username,
      nisn, birth_date, gender, parent_name,
      ...(card_valid_until ? { card_valid_until } : {}),
    }).select().single();
    if (insErr) {
      if ((insErr as { code?: string }).code === "42703") {
        return NextResponse.json({ error: "Kolom detail (nisn/birth_date/gender/parent_name) belum ada di database. Jalankan dulu migration 004_member_details.sql di SQL Editor Supabase (setelah migration 003), lalu ulangi.", results }, { status: 503 });
      }
      results.push({ full_name, class_name, role, ok: false, error: insErr.message }); continue;
    }
    usedCodes.add(member_code); usedUsernames.add(username); existingNames.add(full_name.toLowerCase());
    if (role === "member") {
      // Siswa: tanpa akun di depan; masuk dengan NISN + kata sandi awal.
      usedNisn.add(nisn as string);
      results.push({ full_name, class_name, role, member_code, nisn, ok: true });
      continue;
    }
    const { data: authUser, error: authErr } = await adminSb.auth.admin.createUser({
      email: syntheticEmail(username), password, email_confirm: true,
      user_metadata: { full_name, school_id: auth.schoolId, member_code, role },
    });
    if (authErr || !authUser?.user) {
      await sb.from("profiles").delete().eq("id", profile.id);
      usedCodes.delete(member_code); usedUsernames.delete(username); existingNames.delete(full_name.toLowerCase());
      results.push({ full_name, class_name, role, ok: false, error: authErr?.message ?? "Gagal membuat akun login." }); continue;
    }
    const { error: linkErr } = await sb.from("profiles").update({ user_id: authUser.user.id }).eq("id", profile.id);
    if (linkErr) {
      await adminSb.auth.admin.deleteUser(authUser.user.id);
      await sb.from("profiles").delete().eq("id", profile.id);
      usedCodes.delete(member_code); usedUsernames.delete(username); existingNames.delete(full_name.toLowerCase());
      results.push({ full_name, class_name, role, ok: false, error: `Gagal menautkan akun: ${linkErr.message}` }); continue;
    }
    results.push({ full_name, class_name, role, member_code, username, password, ok: true });
  }
  const okCount = results.filter((r) => r.ok).length;
  const okSiswa = results.filter((r) => r.ok && r.role === "member").length;
  const okGuru = results.filter((r) => r.ok && r.role !== "member").length;
  const parts: string[] = [];
  if (okSiswa > 0) parts.push(`${okSiswa} siswa`);
  if (okGuru > 0) parts.push(`${okGuru} guru`);
  logActivity({
    schoolId: auth.schoolId, actorId: auth.profileId, actorName: auth.name, actorRole: auth.role,
    action: "member.bulk_import", entity: "profiles", entityId: null,
    details: `Impor massal anggota (${parts.join(" + ") || "0"}): ${okCount} berhasil, ${results.length - okCount} gagal`,
  });
  return NextResponse.json({ results, success: okCount, failed: results.length - okCount }, { status: 201 });
}
