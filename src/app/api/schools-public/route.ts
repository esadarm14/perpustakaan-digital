import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";

// Daftar sekolah untuk formulir lengkapi-profil (pengguna yang baru masuk
// lewat Google dan belum punya sekolah). Hanya id dan nama yang
// dikembalikan — nama sekolah adalah informasi publik sekolah itu sendiri,
// bukan data personal siswa. Tanpa route ini, pengguna baru tidak bisa
// memilih sekolah karena RLS schools_read_own mensyaratkan profil.
export async function GET() {
  const adminSb = createAdminSupabase();
  if (!adminSb) return NextResponse.json({ error: "Layanan belum dikonfigurasi di server." }, { status: 503 });
  const { data, error } = await adminSb.from("schools").select("id,name").order("name");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ schools: data ?? [] });
}
