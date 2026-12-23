import { NextResponse } from "next/server";
import type { Role } from "../types";
import { createServerSupabase } from "../supabase/server";
import { createAdminSupabase } from "../supabase/admin";

export interface AuthContext { userId: string; role: Role; schoolId: string; profileId: string | null; demo: boolean; name: string | null; }
export function unauthorized(msg = "Tidak terautentikasi") { return NextResponse.json({ error: msg }, { status: 401 }); }
export function forbidden(msg = "Peran Anda tidak diizinkan untuk aksi ini") { return NextResponse.json({ error: msg }, { status: 403 }); }

/**
 * Penegakan peran di SERVER. Setiap API route wajib memanggil ini.
 * Bila Supabase belum dikonfigurasi, kembalikan demo read-only (tanpa tulis)
 * agar scaffold bisa dibangun & didemokan; tulis selalu ditolak (503).
 */
export async function requireAuth(allowed: Role[]): Promise<{ auth: AuthContext | null; response: NextResponse | null }> {
  const sb = await createServerSupabase();
  if (!sb) {
    // Mode demo: hanya baca untuk katalog/laporan. Route tulis memeriksa auth.demo.
    return { auth: { userId: "demo", role: "admin", schoolId: "demo-school", profileId: null, demo: true, name: "Demo" }, response: null };
  }
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return { auth: null, response: unauthorized() };
  const { data: profile } = await sb.from("profiles").select("id,school_id,role,full_name").eq("user_id", user.id).single();
  if (!profile) return { auth: null, response: unauthorized("Profil belum ditautkan. Klaim kode anggota (AG-xxxx) dulu.") };
  if (!allowed.includes(profile.role as Role)) return { auth: null, response: forbidden() };
  // Heartbeat kehadiran (kolom profiles.last_seen_at, migration 007):
  // fire-and-forget — tidak di-await, tidak boleh menggagalkan atau
  // memperlambat request. Bila kolom belum ada (migrasi 007 belum
  // dijalankan), update gagal diam-diam dan diabaikan.
  try {
    const adminSb = createAdminSupabase();
    if (adminSb && profile.id) {
      void adminSb.from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", profile.id).then(() => undefined, () => undefined);
    }
  } catch { /* abaikan */ }
  return { auth: { userId: user.id, role: profile.role as Role, schoolId: profile.school_id, profileId: profile.id, demo: false, name: (profile.full_name as string | null) ?? null }, response: null };
}
export function rejectDemoWrite(auth: AuthContext) {
  return auth.demo ? NextResponse.json({ error: "Ini mode demo — perubahan tidak disimpan. Hubungkan database sekolah untuk mulai mencatat data." }, { status: 503 }) : null;
}
