import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { namesMatch } from "@/lib/username";

// Melengkapi profil untuk pengguna yang SUDAH login (mis. lewat Google)
// tetapi BELUM punya profil. Route ini sengaja TIDAK memakai requireAuth,
// karena requireAuth menolak pengguna tanpa profil — justru kasus yang
// ditangani di sini. Keamanan ditegakkan manual dan ketat:
//  - pemanggil harus punya sesi Supabase yang sah;
//  - satu profil per user (bila sudah punya profil, ditolak 409);
//  - peran TIDAK PERNAH diambil dari form: profil baru selalu member,
//    dan penautan mandiri hanya boleh ke profil member yang belum tertaut;
//    akun admin/pustakawan harus ditautkan oleh administrator;
//  - sekolah harus ada; bila kode AG-xxxx diisi, kode itu harus milik
//    sekolah yang dipilih.
// Operasi tulis memakai service-role (server saja) karena RLS saat ini
// tidak mengizinkan insert profil oleh member — tetapi semua validasi
// di atas sudah dilakukan SEBELUM tulis apa pun.
const CODE_RE = /^AG-\d{4}$/;

export async function POST(req: Request) {
  const sb = await createServerSupabase();
  if (!sb) return NextResponse.json({ error: "Supabase belum dikonfigurasi." }, { status: 503 });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Tidak terautentikasi. Masuk dulu." }, { status: 401 });

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 }); }
  const b = (body ?? {}) as Record<string, unknown>;
  const full_name = String(b.full_name ?? "").trim();
  const school_id = String(b.school_id ?? "").trim();
  const class_name = String(b.class_name ?? "").trim();
  const member_code = String(b.member_code ?? "").trim().toUpperCase();
  if (!full_name) return NextResponse.json({ error: "Nama lengkap wajib diisi." }, { status: 400 });
  if (!school_id) return NextResponse.json({ error: "Sekolah wajib dipilih." }, { status: 400 });
  if (member_code && !CODE_RE.test(member_code)) {
    return NextResponse.json({ error: "Format kode anggota harus AG-xxxx." }, { status: 400 });
  }

  const adminSb = createAdminSupabase();
  if (!adminSb) return NextResponse.json({ error: "Layanan belum dikonfigurasi di server." }, { status: 503 });

  const { data: existing } = await adminSb.from("profiles").select("id").eq("user_id", user.id).limit(1);
  if (existing && existing.length > 0) {
    return NextResponse.json({ error: "Akun ini sudah punya profil.", member: existing[0] }, { status: 409 });
  }
  const { data: school } = await adminSb.from("schools").select("id").eq("id", school_id).single();
  if (!school) return NextResponse.json({ error: "Sekolah tidak ditemukan." }, { status: 404 });

  if (member_code) {
    // Tautkan ke profil kosong yang sudah dibuat admin untuk sekolah ini.
    const { data: target } = await adminSb.from("profiles").select("id,user_id,role,class_name,full_name").eq("school_id", school_id).eq("member_code", member_code).single();
    if (!target) return NextResponse.json({ error: "Kode anggota tidak ditemukan di sekolah ini." }, { status: 404 });
    if (target.user_id) return NextResponse.json({ error: "Kode ini sudah ditautkan ke akun lain." }, { status: 409 });
    if (target.role !== "member") {
      return NextResponse.json({ error: "Penautan mandiri hanya tersedia untuk anggota. Hubungi administrator sekolah untuk akun staf." }, { status: 403 });
    }
    // Anti-pengambilalihan: kode AG-xxxx hanya 4 digit sehingga bisa
    // ditebak; penautan wajib disertai nama lengkap yang cocok
    // (normalisasi) dengan nama di profil. Lihat /api/claim.
    if (!namesMatch(full_name, String((target as Record<string, unknown>).full_name ?? ""))) {
      return NextResponse.json({ error: "Nama tidak cocok dengan data pemilik kode ini. Periksa ejaan nama Anda, atau minta bantuan admin." }, { status: 403 });
    }
    // Profil staf tidak dapat ditautkan melalui alur publik ini.
    // Nama/kelas dari form dipakai bila profil itu belum punya nama yang
    // bermakna? Tidak: nama profil admin dipertahankan bila sudah ada;
    // yang diperbarui hanya user_id dan kelas bila form mengisinya.
    const { data, error } = await adminSb.from("profiles").update({
      user_id: user.id,
      ...(class_name ? { class_name } : {}),
    }).eq("id", target.id).eq("school_id", school_id).is("user_id", null)
      .select("id,school_id,role,member_code,full_name,class_name").maybeSingle();
    if (error) return NextResponse.json({ error: "Profil tidak dapat ditautkan. Coba lagi atau hubungi administrator." }, { status: 500 });
    if (!data) return NextResponse.json({ error: "Kode ini baru saja ditautkan ke akun lain. Muat ulang dan coba lagi." }, { status: 409 });
    return NextResponse.json({ member: data, linked: true }, { status: 200 });
  }

  // Profil baru: selalu member, dan kelas wajib (siswa).
  if (!class_name) return NextResponse.json({ error: "Kelas wajib diisi untuk siswa." }, { status: 400 });
  const { data: existingCodes } = await adminSb.from("profiles").select("member_code").eq("school_id", school_id);
  const used = new Set((existingCodes ?? []).map((r) => r.member_code));
  let code = "";
  for (let n = 1; n <= 9999; n++) {
    const candidate = `AG-${String(n).padStart(4, "0")}`;
    if (!used.has(candidate)) { code = candidate; break; }
  }
  if (!code) return NextResponse.json({ error: "Tidak ada kode AG-xxxx kosong yang tersisa di sekolah ini." }, { status: 409 });
  const { data, error } = await adminSb.from("profiles").insert({
    school_id, user_id: user.id, role: "member", member_code: code, full_name, class_name,
  }).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ member: data, linked: false }, { status: 201 });
}
