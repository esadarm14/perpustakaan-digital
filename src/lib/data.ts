import type { Book, Loan, Member } from "./types";

// DATA CONTOH — jelas bukan data nyata sekolah. Dipakai hanya saat
// Supabase belum dikonfigurasi, agar build dan demo UI tidak crash.
export const DEMO_SCHOOL_ID = "demo-school";
export const DEMO_BOOKS: Book[] = [
  { id: "b1", school_id: DEMO_SCHOOL_ID, code: "BK-0001", title: "Petualangan di Perpustakaan Ajaib", author: "Contoh Penulis A", publisher: "Penerbit Contoh", isbn: "9780000000001", series: "Seri Perpustakaan", category: "Fiksi", shelf: "Rak A1", copies: 3, available: 2, librarian_pick: true },
  { id: "b2", school_id: DEMO_SCHOOL_ID, code: "BK-0002", title: "Petualangan di Perpustakaan Ajaib 2", author: "Contoh Penulis A", publisher: "Penerbit Contoh", isbn: "9780000000002", series: "Seri Perpustakaan", category: "Fiksi", shelf: "Rak A1", copies: 2, available: 2 },
  { id: "b3", school_id: DEMO_SCHOOL_ID, code: "BK-0003", title: "Sains Seru untuk Anak", author: "Contoh Penulis B", publisher: "Penerbit Contoh", isbn: "9780000000003", category: "Sains", shelf: "Rak B2", copies: 2, available: 0 },
  { id: "b4", school_id: DEMO_SCHOOL_ID, code: "BK-0004", title: "Cerita Rakyat Nusantara", author: "Contoh Penulis C", publisher: "Penerbit Contoh", isbn: "9780000000004", category: "Budaya", shelf: "Rak C1", copies: 4, available: 4, librarian_pick: true },
  { id: "b5", school_id: DEMO_SCHOOL_ID, code: "BK-0005", title: "Matematika Itu Menyenangkan", author: "Contoh Penulis B", publisher: "Penerbit Contoh", isbn: "9780000000005", category: "Sains", shelf: "Rak B2", copies: 1, available: 1 },
];
export const DEMO_MEMBERS: Member[] = [
  { id: "m1", school_id: DEMO_SCHOOL_ID, member_code: "AG-0001", full_name: "Siswa Contoh Satu", class_name: "5A", role: "member" },
  { id: "m2", school_id: DEMO_SCHOOL_ID, member_code: "AG-0002", full_name: "Siswa Contoh Dua", class_name: "5A", role: "member" },
  { id: "m3", school_id: DEMO_SCHOOL_ID, member_code: "AG-0003", full_name: "Pustakawan Contoh", class_name: "", role: "librarian" },
];
export const DEMO_LOANS: Loan[] = [
  { id: "l1", school_id: DEMO_SCHOOL_ID, book_id: "b1", member_id: "m1", borrowed_at: "2026-10-05", due_at: "2026-10-19", returned_at: "2026-10-15", status: "dikembalikan", book_title: "Petualangan di Perpustakaan Ajaib", member_name: "Siswa Contoh Satu" },
  { id: "l2", school_id: DEMO_SCHOOL_ID, book_id: "b3", member_id: "m2", borrowed_at: "2026-10-20", due_at: "2026-11-03", returned_at: null, status: "dipinjam", book_title: "Sains Seru untuk Anak", member_name: "Siswa Contoh Dua" },
  { id: "l3", school_id: DEMO_SCHOOL_ID, book_id: "b4", member_id: "m1", borrowed_at: "2026-09-10", due_at: "2026-09-24", returned_at: null, status: "terlambat", book_title: "Cerita Rakyat Nusantara", member_name: "Siswa Contoh Satu" },
];
export const CATEGORIES = ["Semua", "Fiksi", "Sains", "Budaya"];
export function bookStatus(b: Book): "tersedia" | "dipinjam" { return b.available > 0 ? "tersedia" : "dipinjam"; }
export function downloadFile(filename: string, content: string, mime = "text/csv") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob); const a = document.createElement("a");
  a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
}
export function toCsv(rows: (string | number)[][]): string {
  return rows.map((r) => r.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(",")).join("\n");
}
