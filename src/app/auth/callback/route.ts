import { NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";

// Callback OAuth (Google): menukar ?code= menjadi sesi Supabase, lalu
// mengarahkan sesuai keadaan profil — BUKAN sesuai tombol yang ditekan.
//  - profil member -> /untukku, profil staf (admin/pustakawan) -> /sirkulasi
//  - belum ada profil -> beranda sebagai tamu (hanya melihat katalog)
//  - kode tidak ada / gagal -> /login
// Satu objek respons dipakai dari awal sampai akhir, karena cookie sesi
// dari exchangeCodeForSession ditulis ke objek itu lewat setAll; membuat
// objek redirect baru sesudahnya akan membuang cookie tersebut.
// PERHATIAN: route ini hanya berfungsi setelah provider Google diaktifkan
// di dasbor Supabase (Authentication > Providers > Google) dengan Client
// ID/Secret dari Google Cloud, dan URL callback ini didaftarkan sebagai
// redirect yang diizinkan. Mengaktifkan provider TIDAK bisa dilakukan
// dari kode; itu langkah dasbor yang masih diperlukan (lihat laporan).
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = url.origin;
  const code = url.searchParams.get("code");
  const passwordRecovery = url.searchParams.get("next") === "password-reset";
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!code || !supabaseUrl || !supabaseKey) {
    return NextResponse.redirect(`${origin}${passwordRecovery ? "/lupa-password?gagal=1" : "/login?google=gagal"}`);
  }

  // Objek respons tunggal; tujuannya diubah lewat header Location di akhir.
  const response = NextResponse.redirect(`${origin}/untukku`);
  const cookieStore = await cookies();
  const sb = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (all: { name: string; value: string; options: CookieOptions }[]) => { all.forEach(({ name, value, options }) => response.cookies.set(name, value, options)); },
    },
  });
  const { error } = await sb.auth.exchangeCodeForSession(code);
  if (error) {
    // Tautan reset gagal (sudah dipakai, kedaluwarsa, atau dibuka di browser
    // lain): tunjukkan penjelasan, jangan diam-diam ke halaman masuk.
    response.headers.set("Location", `${origin}${passwordRecovery ? "/lupa-password?gagal=1" : "/login?google=gagal"}`);
    return response;
  }
  if (passwordRecovery) {
    response.headers.set("Location", `${origin}/ganti-password`);
    return response;
  }
  const { data: { user } } = await sb.auth.getUser();
  if (!user) {
    response.headers.set("Location", `${origin}/login`);
    return response;
  }
  const { data: profile } = await sb.from("profiles").select("role").eq("user_id", user.id).single();
  if (!profile) {
    response.headers.set("Location", `${origin}/`);
    return response;
  }
  response.headers.set("Location", `${origin}${profile.role === "member" ? "/untukku" : "/sirkulasi"}`);
  return response;
}
