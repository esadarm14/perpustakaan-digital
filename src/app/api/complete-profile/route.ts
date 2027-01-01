import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { MEMBER_CODE_RE } from "@/lib/member-code";
import { namesMatch } from "@/lib/username";

// Melengkapi profil untuk pengguna yang SUDAH login (mis. lewat Google)
// tetapi BELUM punya profil. Route ini sengaja TIDAK memakai requireAuth,
// karena requireAuth menolak pengguna tanpa profil — justru kasus yang
// ditangani di sini. Keamanan ditegakkan manual dan ketat:
//  - pemanggil harus punya sesi Supabase yang sah;
//  - satu profil per user (bila sudah punya profil, ditolak 409);
//  - route ini TIDAK PERNAH membuat profil baru: hanya menautkan ke data
//    siswa yang sudah didaftarkan sekolah (NISN + nama cocok). Orang luar
//    tetap menjadi tamu yang hanya bisa melihat katalog;
//  - hanya profil member yang belum tertaut; akun admin/pustakawan harus
//    ditautkan oleh administrator;
//  - NISN harus milik sekolah yang dipilih.
// Operasi tulis memakai service-role (server saja) karena RLS saat ini
// tidak mengizinkan insert profil oleh member — tetapi semua validasi
// di atas sudah dilakukan SEBELUM tulis apa pun.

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
  const member_code = String(b.member_code ?? "").trim().toUpperCase();
  if (!full_name) return NextResponse.json({ error: "Nama lengkap wajib diisi." }, { status: 400 });
  if (!school_id) return NextResponse.json({ error: "Sekolah wajib dipilih." }, { status: 400 });
  if (!MEMBER_CODE_RE.test(member_code)) {
    return NextResponse.json({ error: "NISN wajib diisi dan hanya berupa angka." }, { status: 400 });
  }

  const adminSb = createAdminSupabase();
  if (!adminSb) return NextResponse.json({ error: "Layanan belum dikonfigurasi di server." }, { status: 503 });

  const { data: existing } = await adminSb.from("profiles").select("id").eq("user_id", user.id).limit(1);
  if (existing && existing.length > 0) {
    return NextResponse.json({ error: "Akun ini sudah punya profil.", member: existing[0] }, { status: 409 });
  }
  const { data: school } = await adminSb.from("schools").select("id").eq("id", school_id).single();
  if (!school) return NextResponse.json({ error: "Sekolah tidak ditemukan." }, { status: 404 });

  // Tautkan ke profil kosong yang sudah dibuat admin untuk sekolah ini.
  const { data: target } = await adminSb.from("profiles").select("id,user_id,role,full_name").eq("school_id", school_id).eq("member_code", member_code).single();
  if (!target) return NextResponse.json({ error: "NISN tidak ditemukan di data sekolah ini. Minta pustakawan memeriksa datamu." }, { status: 404 });
  if (target.user_id) return NextResponse.json({ error: "NISN ini sudah punya akun. Keluar dulu, lalu masuk dengan NISN dan kata sandimu." }, { status: 409 });
  if (target.role !== "member") {
    return NextResponse.json({ error: "Penautan mandiri hanya tersedia untuk anggota. Hubungi administrator sekolah untuk akun staf." }, { status: 403 });
  }
  // Anti-pengambilalihan: penautan wajib disertai nama lengkap yang
  // cocok (normalisasi) dengan nama di profil. Lihat /api/claim.
  if (!namesMatch(full_name, String((target as Record<string, unknown>).full_name ?? ""))) {
    return NextResponse.json({ error: "Nama tidak cocok dengan data NISN ini. Periksa ejaan nama Anda, atau minta bantuan admin." }, { status: 403 });
  }
  // Profil staf tidak dapat ditautkan melalui alur publik ini.
  const { data, error } = await adminSb.from("profiles").update({ user_id: user.id }).eq("id", target.id).eq("school_id", school_id).is("user_id", null)
    .select("id,school_id,role,member_code,full_name,class_name").maybeSingle();
  if (error) return NextResponse.json({ error: "Profil tidak dapat ditautkan. Coba lagi atau hubungi administrator." }, { status: 500 });
  if (!data) return NextResponse.json({ error: "NISN ini baru saja ditautkan ke akun lain. Muat ulang dan coba lagi." }, { status: 409 });
  return NextResponse.json({ member: data, linked: true }, { status: 200 });
}
