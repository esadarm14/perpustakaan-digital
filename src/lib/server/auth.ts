import { NextResponse } from "next/server";
import type { Role } from "../types";
import { createServerSupabase } from "../supabase/server";

export interface AuthContext { userId: string; role: Role; schoolId: string; profileId: string | null; demo: boolean; }
export function unauthorized(msg = "Tidak terautentikasi") { return NextResponse.json({ error: msg }, { status: 401 }); }
export function forbidden(msg = "Peran Anda tidak diizinkan untuk aksi ini") { return NextResponse.json({ error: msg }, { status: 403 }); }

/**
 * Penegakan peran di SERVER. Setiap API route wajib memanggil ini.
 * Bila Supabase belum dikonfigurasi, kembalikan demo read-only (tanpa tulis)
 * agar scaffold bisa dibangun & didemokan; tulis selalu ditolak (503).
 */
export async function requireAuth(allowed: Role[]): Promise<{ auth: AuthContext | null; response: NextResponse | null }> {
  const sb = createServerSupabase();
  if (!sb) {
    // Mode demo: hanya baca untuk katalog/laporan. Route tulis memeriksa auth.demo.
    return { auth: { userId: "demo", role: "admin", schoolId: "demo-school", profileId: null, demo: true }, response: null };
  }
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { auth: null, response: unauthorized() };
  const { data: profile } = await sb.from("profiles").select("id,school_id,role").eq("user_id", user.id).single();
  if (!profile) return { auth: null, response: unauthorized("Profil belum ditautkan. Klaim kode anggota (AG-xxxx) dulu.") };
  if (!allowed.includes(profile.role as Role)) return { auth: null, response: forbidden() };
  return { auth: { userId: user.id, role: profile.role as Role, schoolId: profile.school_id, profileId: profile.id, demo: false }, response: null };
}
export function rejectDemoWrite(auth: AuthContext) {
  return auth.demo ? NextResponse.json({ error: "Supabase belum dikonfigurasi — aksi tulis dinonaktifkan di mode demo." }, { status: 503 }) : null;
}
