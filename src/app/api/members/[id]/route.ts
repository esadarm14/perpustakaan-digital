import { NextResponse } from "next/server";
import { requireAuth, rejectDemoWrite } from "@/lib/server/auth";
import { logActivity } from "@/lib/server/activity";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { normalizeUsername, isValidUsername, syntheticEmail } from "@/lib/username";
import { isValidNisn, normalizeNisn } from "@/lib/server/nisn-login.mjs";

// PATCH /api/members/[id] — hanya Admin. Mengubah data pribadi anggota
// dan/atau akses loginnya. YANG TIDAK BOLEH DIUBAH lewat endpoint ini:
// member_code (identitas permanen anggota) dan role (peran diubah lewat
// jalur lain, bukan di sini — dengan begitu admin tidak mungkin
// mengunci dirinya sendiri menjadi non-admin lewat endpoint ini).
// - Data pribadi: full_name, class_name, nisn, birth_date (YYYY-MM-DD),
//   gender ("Laki-laki"/"Perempuan"), parent_name, dan card_valid_until
//   (masa berlaku kartu, YYYY-MM-DD, migration 005). Bila migration 005
//   belum dijalankan dan card_valid_until diminta diubah, respons 503
//   menjelaskan migrasi yang harus dijalankan.
// - Login: username baru (validasi sama seperti pembuatan: huruf kecil,
//   pola yang diizinkan, unik per sekolah, bentrok 409) dan/atau kata
//   sandi baru (minimal 8 karakter, diubah lewat Supabase Admin API).
//   Kata sandi TIDAK PERNAH disimpan di tabel profiles, log, atau
//   respons — ia hanya diteruskan ke Supabase Auth (ter-hash di sana).
//   Bila profil belum punya akun login (user_id null), username dan
//   kata sandi harus diberikan bersamaan agar akun baru bisa dibuat;
//   bila hanya salah satu yang diberikan, permintaan ditolak.
// - Bila kolom username (migration 003) atau kolom detail (migration
//   004) belum ada, respons 503 menjelaskan migrasi yang harus
//   dijalankan, bukan gagal samar.
function is42703(e: unknown) { return (e as { code?: string })?.code === "42703"; }
function cleanDate(v: unknown): string | null | undefined {
  if (v === undefined) return undefined;
  const s = String(v ?? "").trim();
  if (!s) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (iso) return s;
  const dmy = /^(\d{2})[-/](\d{2})[-/](\d{4})$/.exec(s);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  return "__invalid__";
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { auth, response } = await requireAuth(["admin"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const demoErr = rejectDemoWrite(auth); if (demoErr) return demoErr;
  const { id } = await params;
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 }); }
  const b = (body ?? {}) as Record<string, unknown>;
  if (b.member_code !== undefined || b.role !== undefined) {
    return NextResponse.json({ error: "Kode anggota (AG-xxxx) dan peran tidak dapat diubah lewat endpoint ini." }, { status: 400 });
  }
  const sb = (await createServerSupabase())!;
  const { data: target, error: fetchErr } = await sb.from("profiles").select("*").eq("id", id).eq("school_id", auth.schoolId).single();
  const oldUsername = target?.username as string | null | undefined;
  if (fetchErr || !target) return NextResponse.json({ error: "Anggota tidak ditemukan di sekolah ini." }, { status: 404 });

  // card_valid_until bersifat pelengkap (migration 005). Deteksi kolomnya
  // sekali di sini: bila belum ada dan admin meminta MENGISI masa
  // berlaku (nilai tidak kosong), jelaskan migrasinya (503). Bila belum
  // ada dan nilainya kosong, lewati diam-diam agar ubahan lain tetap
  // bisa disimpan — form Ubah selalu mengirim field ini.
  const patch: Record<string, unknown> = {};
  if (b.card_valid_until !== undefined) {
    const v = cleanDate(b.card_valid_until);
    if (v === "__invalid__") return NextResponse.json({ error: "Format masa berlaku kartu tidak valid (pakai YYYY-MM-DD)." }, { status: 400 });
    if (v) {
      const { error: colErr } = await sb.from("profiles").select("card_valid_until").limit(1);
      if (colErr && is42703(colErr)) {
        return NextResponse.json({ error: "Kolom masa berlaku kartu belum ada di database. Jalankan dulu migration 005_card_validity.sql di SQL Editor Supabase (setelah migration 004), lalu ulangi." }, { status: 503 });
      }
      patch.card_valid_until = v;
    } else if ("card_valid_until" in (target as Record<string, unknown>)) {
      // Kosongkan hanya bila kolomnya memang ada (target hasil select("*")
      // tidak punya properti ini bila migration 005 belum dijalankan).
      patch.card_valid_until = null;
    }
  }

  if (b.full_name !== undefined) {
    const v = String(b.full_name ?? "").trim();
    if (!v) return NextResponse.json({ error: "Nama lengkap tidak boleh kosong." }, { status: 400 });
    patch.full_name = v;
  }
  if (b.class_name !== undefined) patch.class_name = String(b.class_name ?? "").trim();
  if (b.nisn !== undefined) {
    if (target.role === "member") {
      // Siswa masuk memakai NISN: wajib, hanya angka, dan unik di sekolah.
      const nisn = normalizeNisn(b.nisn);
      if (!nisn) return NextResponse.json({ error: "NISN siswa tidak boleh dikosongkan, karena siswa masuk memakai NISN." }, { status: 400 });
      if (!isValidNisn(nisn)) return NextResponse.json({ error: "NISN hanya boleh berisi angka." }, { status: 400 });
      if (nisn !== target.nisn) {
        const { data: sameNisn } = await sb.from("profiles").select("full_name").eq("school_id", auth.schoolId).eq("role", "member").eq("nisn", nisn).neq("id", target.id).limit(1);
        if ((sameNisn ?? []).length > 0) return NextResponse.json({ error: `NISN ${nisn} sudah dipakai oleh ${sameNisn![0].full_name}.` }, { status: 409 });
      }
      patch.nisn = nisn;
      // Kode anggota siswa = NISN, jadi ikut diperbarui.
      patch.member_code = nisn;
    } else {
      patch.nisn = String(b.nisn ?? "").trim() || null;
    }
  }
  if (b.birth_date !== undefined) {
    const d = cleanDate(b.birth_date);
    if (d === "__invalid__") return NextResponse.json({ error: "Format tanggal lahir tidak valid (pakai YYYY-MM-DD)." }, { status: 400 });
    patch.birth_date = d;
  }
  if (b.gender !== undefined) {
    const g = String(b.gender ?? "").trim();
    if (g !== "" && !["Laki-laki", "Perempuan"].includes(g)) {
      return NextResponse.json({ error: "Jenis kelamin tidak valid (Laki-laki atau Perempuan)." }, { status: 400 });
    }
    patch.gender = g || null;
  }
  if (b.parent_name !== undefined) patch.parent_name = String(b.parent_name ?? "").trim() || null;
  if (b.card_valid_until !== undefined) {
    const d = cleanDate(b.card_valid_until);
    if (d === "__invalid__") return NextResponse.json({ error: "Format masa berlaku kartu tidak valid (pakai YYYY-MM-DD)." }, { status: 400 });
    patch.card_valid_until = d;
  }

  // Perubahan login.
  const usernameProvided = b.username !== undefined && normalizeUsername(b.username) !== "";
  // Mengosongkan username hanya ditolak bila anggota itu sudah punya
  // username — form edit mengirim "" untuk anggota yang memang belum
  // punya username, dan itu berarti "tidak diubah", bukan "dihapus".
  const usernameCleared = b.username !== undefined && normalizeUsername(b.username) === "" && Boolean(target.username);
  if (usernameCleared) return NextResponse.json({ error: "Username tidak boleh dikosongkan lewat endpoint ini." }, { status: 400 });
  const newUsername = usernameProvided ? normalizeUsername(b.username) : null;
  const newPassword = typeof b.password === "string" ? b.password : "";
  if (newUsername && !isValidUsername(newUsername)) {
    return NextResponse.json({ error: "Username hanya boleh huruf kecil, angka, titik, garis bawah, atau strip, 3–30 karakter." }, { status: 400 });
  }
  if (newPassword && newPassword.length < 8) {
    return NextResponse.json({ error: "Kata sandi baru minimal 8 karakter." }, { status: 400 });
  }
  if (newUsername && newUsername !== target.username) {
    const { data: clash, error: clashErr } = await sb.from("profiles").select("id").eq("school_id", auth.schoolId).eq("username", newUsername).limit(1);
    if (clashErr) {
      if (is42703(clashErr)) return NextResponse.json({ error: "Kolom username belum ada di database. Jalankan dulu migration 003_username.sql di SQL Editor Supabase, lalu ulangi." }, { status: 503 });
      return NextResponse.json({ error: clashErr.message }, { status: 500 });
    }
    if ((clash ?? []).length > 0) return NextResponse.json({ error: `Username ${newUsername} sudah dipakai di sekolah ini.` }, { status: 409 });
  }
  const wantsLoginChange = Boolean(newUsername && newUsername !== oldUsername) || Boolean(newPassword);
  if (wantsLoginChange && !target.user_id && !(newUsername && newPassword)) {
    return NextResponse.json({ error: "Profil ini belum punya akun login, jadi username dan kata sandi baru harus diisi keduanya agar akun login bisa dibuat." }, { status: 400 });
  }

  if (Object.keys(patch).length > 0 || (newUsername && newUsername !== oldUsername)) {
    const { data, error } = await sb.from("profiles").update({
      ...patch,
      ...(newUsername && newUsername !== oldUsername ? { username: newUsername } : {}),
    }).eq("id", target.id).select().single();
    if (error) {
      if (is42703(error)) return NextResponse.json({ error: "Kolom detail belum ada di database. Jalankan dulu migration 004_member_details.sql di SQL Editor Supabase (setelah migration 003), lalu ulangi." }, { status: 503 });
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    Object.assign(target, data);
  }

  // Terapkan perubahan login ke Supabase Auth (service-role, server saja).
  if (wantsLoginChange) {
    const adminSb = createAdminSupabase();
    if (!adminSb) return NextResponse.json({ error: "Service-role Supabase belum dikonfigurasi di server, sehingga akses login tidak bisa diubah. Data pribadi sudah tersimpan; ulangi perubahan login setelah env server dilengkapi." }, { status: 503 });
    if (target.user_id) {
      const updates: { email?: string; email_confirm?: boolean; password?: string } = {};
      // email_confirm: true — email sintetis (.local) tidak bisa menerima
      // email konfirmasi, jadi akun harus tetap terkonfirmasi setelah
      // username (email) diganti; kalau tidak, siswa bisa terkunci tidak
      // bisa masuk bila "Confirm email" aktif di pengaturan Auth.
      if (newUsername && newUsername !== oldUsername) { updates.email = syntheticEmail(newUsername); updates.email_confirm = true; }
      if (newPassword) updates.password = newPassword;
      const { error: authErr } = await adminSb.auth.admin.updateUserById(target.user_id as string, updates);
      if (authErr) {
        // Kembalikan username profil agar tidak berbeda dengan akun auth.
        if (newUsername && newUsername !== oldUsername) {
          await sb.from("profiles").update({ username: oldUsername ?? null }).eq("id", target.id);
        }
        return NextResponse.json({ error: `Data pribadi tersimpan, tetapi akses login gagal diubah: ${authErr.message}` }, { status: 500 });
      }
    } else {
      // Profil tanpa akun login: buatkan akun baru, lalu tautkan.
      const { data: authUser, error: authErr } = await adminSb.auth.admin.createUser({
        email: syntheticEmail(newUsername!), password: newPassword,
        email_confirm: true,
        user_metadata: { full_name: target.full_name, school_id: auth.schoolId, member_code: target.member_code },
      });
      if (authErr || !authUser?.user) {
        return NextResponse.json({ error: `Data pribadi tersimpan, tetapi akun login gagal dibuat: ${authErr?.message ?? "galat tidak diketahui"}` }, { status: 500 });
      }
      const { error: linkErr } = await sb.from("profiles").update({ user_id: authUser.user.id }).eq("id", target.id);
      if (linkErr) {
        await adminSb.auth.admin.deleteUser(authUser.user.id);
        return NextResponse.json({ error: `Data pribadi tersimpan, tetapi akun login gagal ditautkan: ${linkErr.message}` }, { status: 500 });
      }
      target.user_id = authUser.user.id;
    }
  }

  // Catat perubahan (fire-and-forget: kegagalan log tidak membatalkan ubahan).
  // - Reset kata sandi dicatat sebagai aksi tersendiri agar mudah diaudit.
  // - Perubahan data lain diringkas per field yang berubah; masa berlaku
  //   kartu disebut eksplisit bila ikut berubah.
  const changedLabels: string[] = [];
  const fieldLabel: Record<string, string> = {
    full_name: "nama", class_name: "kelas", nisn: "NISN", birth_date: "tanggal lahir",
    gender: "jenis kelamin", parent_name: "nama orang tua/wali", card_valid_until: "masa berlaku kartu",
  };
  for (const k of Object.keys(patch)) if (fieldLabel[k]) changedLabels.push(fieldLabel[k]);
  if (newUsername && newUsername !== oldUsername) changedLabels.push("username");
  const who = `${target.full_name} (${target.member_code})`;
  if (newPassword) {
    logActivity({
      schoolId: auth.schoolId, actorId: auth.profileId, actorName: auth.name, actorRole: auth.role,
      action: "member.password_reset", entity: "profiles", entityId: target.id,
      details: `Reset kata sandi untuk ${who}`,
    });
  }
  if (changedLabels.length > 0) {
    logActivity({
      schoolId: auth.schoolId, actorId: auth.profileId, actorName: auth.name, actorRole: auth.role,
      action: "member.update", entity: "profiles", entityId: target.id,
      details: `Mengubah data ${who}: ${changedLabels.join(", ")}`,
    });
  }
  // Respons TIDAK PERNAH berisi kata sandi maupun email sintetis internal.
  const { user_id, ...safe } = target as Record<string, unknown>;
  void user_id;
  return NextResponse.json({ member: safe });
}
