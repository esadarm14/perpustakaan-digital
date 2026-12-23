import { NextResponse } from "next/server";
import { requireAuth, rejectDemoWrite } from "@/lib/server/auth";
import { logActivity, roleLabel } from "@/lib/server/activity";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { normalizeUsername, isValidUsername, syntheticEmail } from "@/lib/username";
import { DEMO_MEMBERS } from "@/lib/data";
import { isValidNisn, normalizeNisn } from "@/lib/server/nisn-login.mjs";
import type { Role } from "@/lib/types";

const CODE_RE = /^AG-\d{4}$/;
const VALID_ROLES: Role[] = ["admin", "librarian", "member"];

export async function GET() {
  const { auth, response } = await requireAuth(["admin", "librarian", "member"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (auth.demo) return NextResponse.json({ members: auth.role === "member" ? DEMO_MEMBERS.slice(0, 1) : DEMO_MEMBERS, demo: true });
  const sb = (await createServerSupabase())!;
  if (auth.role === "member") {
    const { data } = await sb.from("profiles").select("*").eq("id", auth.profileId!).single();
    return NextResponse.json({ members: data ? [data] : [] });
  }
  // Urutan: admin dulu, lalu pustakawan, lalu siswa dikelompokkan per
  // kelas (I, II, III, IV, V, VI — urutan alfabetis angka Romawi ini sudah
  // tepat), dan di dalam tiap kelas urut nama A–Z. class_name null
  // (mis. admin/guru) otomatis di belakang dalam urutan ASC.
  const { data, error } = await sb.from("profiles").select("*").eq("school_id", auth.schoolId)
    .order("role", { ascending: true }).order("class_name", { ascending: true }).order("full_name", { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ members: data });
}

// POST — hanya Admin. Membuat profil baru, dengan dua mode:
//  - Tanpa username/kata sandi: profil dibuat dengan user_id null.
//    Pemiliknya membuat akun login sendiri lalu menautkannya lewat klaim
//    AG-xxxx, atau ditautkan admin lewat dasbor. (Catatan lama yang tetap
//    berlaku: rute /api/claim mensyaratkan pemanggil sudah punya profil,
//    sehingga pengguna yang belum punya profil sama sekali belum bisa
//    menautkan sendiri lewat klaim.)
//  - Dengan username + kata sandi: admin sekaligus membuatkan AKUN LOGIN.
//    Karena Supabase Auth memakai email, username dipetakan ke email
//    sintetis internal (lihat src/lib/username.ts) yang TIDAK PERNAH
//    ditampilkan ke siswa dan TIDAK PERNAH dipakai untuk mengirim email.
//    Akun dibuat lewat Supabase Admin API dengan service-role key yang
//    hanya ada di server, email_confirm true, lalu user_id ditautkan ke
//    profil. Kata sandi TIDAK PERNAH disimpan di profiles/log/respons.
//    Mode ini memerlukan kolom profiles.username (migration 003); bila
//    kolom itu belum ada, respons menjelaskan hal itu, bukan gagal samar.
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
  // Siswa masuk memakai NISN, jadi NISN wajib untuk siswa dan hanya angka.
  const nisn = role === "member" ? normalizeNisn(b.nisn) : String(b.nisn ?? "").trim();
  if (role === "member" && !nisn) return NextResponse.json({ error: "NISN wajib diisi untuk siswa, karena siswa masuk memakai NISN." }, { status: 400 });
  if (role === "member" && !isValidNisn(nisn)) return NextResponse.json({ error: "NISN hanya boleh berisi angka." }, { status: 400 });
  const requestedCode = typeof b.member_code === "string" ? b.member_code.trim().toUpperCase() : "";
  if (requestedCode && !CODE_RE.test(requestedCode)) {
    return NextResponse.json({ error: "Format kode anggota harus AG-xxxx (contoh: AG-0001)." }, { status: 400 });
  }
  // Kredensial akses yang dibuatkan admin: keduanya wajib bersamaan,
  // tidak boleh hanya salah satu, dan kata sandi tidak pernah disimpan
  // atau dikembalikan di respons mana pun.
  const username = normalizeUsername(b.username);
  const password = typeof b.password === "string" ? b.password : "";
  const wantsLogin = username !== "" || password !== "";
  if (wantsLogin) {
    if (!username || !password) {
      return NextResponse.json({ error: "Username dan kata sandi harus diisi keduanya bila ingin langsung membuatkan akses login." }, { status: 400 });
    }
    if (!isValidUsername(username)) {
      return NextResponse.json({ error: "Username hanya boleh huruf kecil, angka, titik, garis bawah, atau strip, 3–30 karakter." }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ error: "Kata sandi minimal 8 karakter." }, { status: 400 });
    }
  }
  const sb = (await createServerSupabase())!;
  if (role === "member") {
    const { data: sameNisn } = await sb.from("profiles").select("full_name").eq("school_id", auth.schoolId).eq("role", "member").eq("nisn", nisn).limit(1);
    if ((sameNisn ?? []).length > 0) return NextResponse.json({ error: `NISN ${nisn} sudah dipakai oleh ${sameNisn![0].full_name}.` }, { status: 409 });
  }
  // Siswa: kode anggota = NISN. Guru/staf: AG-xxxx (NIK tidak dipakai).
  let member_code = role === "member" ? nisn : requestedCode;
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
  if (wantsLogin) {
    // Username unik per sekolah. Bila kolom username belum ada (migration
    // 003 belum dijalankan), Postgres mengembalikan 42703 — jelaskan itu.
    const { data: clash, error: clashErr } = await sb.from("profiles").select("id").eq("school_id", auth.schoolId).eq("username", username).limit(1);
    if (clashErr) {
      if ((clashErr as { code?: string }).code === "42703") {
        return NextResponse.json({ error: "Kolom username belum ada di database. Jalankan dulu migration 003_username.sql di SQL Editor Supabase, lalu ulangi." }, { status: 503 });
      }
      return NextResponse.json({ error: clashErr.message }, { status: 500 });
    }
    if ((clash ?? []).length > 0) {
      return NextResponse.json({ error: `Username ${username} sudah dipakai di sekolah ini.` }, { status: 409 });
    }
  }
  const { data, error } = await sb.from("profiles").insert({
    school_id: auth.schoolId, user_id: null, role, member_code, full_name, class_name,
    ...(nisn ? { nisn } : {}),
    ...(wantsLogin ? { username } : {}),
  }).select().single();
  if (error) {
    if ((error as { code?: string }).code === "42703") {
      return NextResponse.json({ error: "Kolom username belum ada di database. Jalankan dulu migration 003_username.sql di SQL Editor Supabase, lalu ulangi." }, { status: 503 });
    }
    if ((error as { code?: string }).code === "23505") {
      return NextResponse.json({ error: `Kode ${member_code} sudah dipakai di sekolah ini.` }, { status: 409 });
    }
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (!wantsLogin) {
    logActivity({
      schoolId: auth.schoolId, actorId: auth.profileId, actorName: auth.name, actorRole: auth.role,
      action: "member.create", entity: "profiles", entityId: data.id,
      details: `Menambah ${roleLabel(role).toLowerCase()}: ${full_name} (${member_code}) — ${role === "member" ? "masuk dengan NISN" : "tanpa akses login"}`,
    });
    return NextResponse.json({ member: data }, { status: 201 });
  }

  // Buatkan akun auth lewat Supabase Admin API (service-role, server saja).
  const adminSb = createAdminSupabase();
  if (!adminSb) {
    // Profil sudah dibuat; jangan biarkan profil yatim tanpa penjelasan.
    await sb.from("profiles").delete().eq("id", data.id);
    return NextResponse.json({ error: "Service-role Supabase belum dikonfigurasi di server, sehingga akun login tidak bisa dibuat. Profil dibatalkan; coba lagi setelah env server dilengkapi." }, { status: 503 });
  }
  const { data: authUser, error: authErr } = await adminSb.auth.admin.createUser({
    email: syntheticEmail(username),
    password,
    email_confirm: true,
    user_metadata: { full_name, school_id: auth.schoolId, member_code },
  });
  if (authErr || !authUser?.user) {
    await sb.from("profiles").delete().eq("id", data.id);
    const msg = /already registered|already exists/i.test(authErr?.message ?? "")
      ? "Email internal untuk username itu sudah terdaftar. Pilih username lain."
      : (authErr?.message ?? "Gagal membuat akun login.");
    return NextResponse.json({ error: msg }, { status: 400 });
  }
  const { error: linkErr } = await sb.from("profiles").update({ user_id: authUser.user.id }).eq("id", data.id);
  if (linkErr) {
    // Rollback: hapus akun auth yang baru dibuat dan profilnya.
    await adminSb.auth.admin.deleteUser(authUser.user.id);
    await sb.from("profiles").delete().eq("id", data.id);
    return NextResponse.json({ error: `Gagal menautkan akun login ke profil: ${linkErr.message}` }, { status: 500 });
  }
  // Respons TIDAK PERNAH berisi kata sandi maupun email sintetis internal.
  logActivity({
    schoolId: auth.schoolId, actorId: auth.profileId, actorName: auth.name, actorRole: auth.role,
    action: "member.create", entity: "profiles", entityId: data.id,
    details: `Menambah ${roleLabel(role).toLowerCase()}: ${full_name} (${member_code}) — dengan akses login (username ${username})`,
  });
  return NextResponse.json({ member: { ...data, user_id: authUser.user.id, username }, login_created: true }, { status: 201 });
}
