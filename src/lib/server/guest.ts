import { createServerSupabase } from "../supabase/server";
import { createAdminSupabase } from "../supabase/admin";
import type { Book } from "../types";

// TAMU: orang yang sudah masuk (lewat Google) tetapi tidak punya profil
// anggota. Tamu hanya boleh MEMBACA katalog. Ia tidak punya kode anggota,
// jadi tidak bisa meminjam, dan requireAuth menolaknya di semua API lain.
export interface Guest { userId: string; name: string; email: string }

/** Tamu dari sesi sekarang; null bila belum masuk atau sudah punya profil. */
export async function getGuest(): Promise<Guest | null> {
  const sb = await createServerSupabase();
  if (!sb) return null;
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const { data: profile, error } = await sb.from("profiles").select("id").eq("user_id", user.id).maybeSingle();
  if (error || profile) return null;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  return { userId: user.id, name: String(meta.full_name ?? meta.name ?? "").trim() || "Tamu", email: user.email ?? "" };
}

const GUEST_FIELDS = ["id", "school_id", "code", "title", "author", "publisher", "isbn", "series", "category", "shelf", "copies", "available", "librarian_pick", "cover_url"] as const;

/** Katalog untuk tamu. RLS menolak pembaca tanpa profil, jadi dibaca dengan
 *  service-role; pemanggil WAJIB memastikan getGuest() tidak null dulu. */
export async function guestCatalog(): Promise<Book[] | null> {
  const adminSb = createAdminSupabase();
  if (!adminSb) return null;
  const { data: schools } = await adminSb.from("schools").select("id,name");
  const all = (schools ?? []) as { id: string; name: string }[];
  // Situs ini milik satu sekolah. Bila database berisi sekolah lain (mis.
  // data contoh), pakai CATALOG_SCHOOL_ID atau nama sekolah pemilik situs.
  const school = all.find((s) => s.id === process.env.CATALOG_SCHOOL_ID)
    ?? (all.length === 1 ? all[0] : all.find((s) => /gunung\s*gede\s*0?3/i.test(s.name)));
  if (!school) return null;
  const { data, error } = await adminSb.from("books").select("*").eq("school_id", school.id);
  if (error) return null;
  return (data ?? []).map((row) => Object.fromEntries(GUEST_FIELDS.map((k) => [k, (row as Record<string, unknown>)[k] ?? null])) as unknown as Book);
}
