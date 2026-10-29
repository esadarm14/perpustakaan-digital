import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { normalizeUsername, isValidUsername, syntheticEmail } from "@/lib/username";

// Memetakan username -> email sintetis internal agar halaman login bisa
// memanggil signInWithPassword. Route ini TIDAK memerlukan sesi, karena
// dipakai SEBELUM login — tetapi ia hanya mengembalikan email sintetis
// (bukan nama, peran, kode anggota, atau data lain), dan menolak bila
// username tidak ditemukan atau ambigu (dipakai di lebih dari satu
// sekolah, karena username hanya unik per sekolah). Keberadaan username
// memang bisa ditebak dari respons ini, sama seperti keberadaan email
// pada formulir login pada umumnya; tidak ada data personal yang bocor.
export async function POST(req: Request) {
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 }); }
  const username = normalizeUsername((body as Record<string, unknown>).username);
  if (!isValidUsername(username)) {
    return NextResponse.json({ error: "Username tidak valid." }, { status: 400 });
  }
  const adminSb = createAdminSupabase();
  if (!adminSb) return NextResponse.json({ error: "Layanan login belum dikonfigurasi di server." }, { status: 503 });
  const { data, error } = await adminSb.from("profiles").select("id").eq("username", username).limit(2);
  if (error) {
    if ((error as { code?: string }).code === "42703") {
      return NextResponse.json({ error: "Fitur username belum aktif: migration 003_username.sql belum dijalankan." }, { status: 503 });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data || data.length === 0) return NextResponse.json({ error: "Username tidak ditemukan." }, { status: 404 });
  if (data.length > 1) {
    return NextResponse.json({ error: "Username ini dipakai di lebih dari satu sekolah. Masuk memakai email akun Anda." }, { status: 409 });
  }
  return NextResponse.json({ email: syntheticEmail(username) });
}
