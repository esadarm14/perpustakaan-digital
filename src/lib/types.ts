export type Role = "admin" | "librarian" | "member";
export type BookStatus = "tersedia" | "dipinjam";
export interface Book {
  id: string; school_id: string; code: string; title: string; author: string;
  publisher?: string; isbn?: string; series?: string; category: string; shelf: string;
  copies: number; available: number; librarian_pick?: boolean;
  // Foto sampul (migration 010). Null = sampul otomatis.
  cover_url?: string | null;
}
export interface Member {
  id: string; user_id?: string | null; school_id: string; member_code: string;
  full_name: string; class_name?: string; role: Role; username?: string | null;
  // Detail anggota (migration 004). Hanya dibaca pemilik profil sendiri
  // dan staf lewat RLS profiles_self. Status penerima MBG dan posisi
  // dari file sumber SENGAJA TIDAK disimpan di profil.
  nisn?: string | null; birth_date?: string | null; gender?: string | null; parent_name?: string | null;
  // Masa berlaku kartu anggota (migration 005, format YYYY-MM-DD).
  // Berlaku hingga 31 Desember tahun tersebut; null = tidak ada masa
  // berlaku (peran non-siswa atau anggota lama yang belum diisi).
  // Kartu kedaluwarsa menolak peminjaman baru di POST /api/loans.
  card_valid_until?: string | null;
}
export interface Loan {
  id: string; school_id: string; book_id: string; member_id: string;
  borrowed_at: string; due_at: string; returned_at?: string | null; status: "dipinjam" | "dikembalikan" | "terlambat";
  book_title?: string; member_name?: string;
}
export const ROLES: Record<Role, string> = {
  admin: "Admin Perpustakaan", librarian: "Pustakawan", member: "Anggota",
};
// Matriks peran (cerminan RLS di SQL; UI hanya mengikuti hasil server).
export function can(role: Role | null | undefined, action: "manage_books" | "circulation" | "delete_data" | "manage_settings" | "view_reports" | "import_books" | "view_all_members"): boolean {
  if (!role) return false;
  if (role === "admin") return true;
  if (role === "librarian") return ["manage_books", "circulation", "view_reports", "import_books", "view_all_members"].includes(action);
  return false; // anggota: hanya katalog, Untukku, riwayat sendiri (ditangani API)
}
export function isConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}
