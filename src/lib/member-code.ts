// Kode anggota:
// - Siswa: NISN-nya sendiri (hanya angka, 4–20 digit). Kode siswa selalu
//   sama dengan NISN dan ikut berubah bila NISN diubah.
// - Guru/pustakawan/admin: tetap AG-xxxx. NIK guru SENGAJA tidak dipakai
//   sebagai kode karena kode tercetak di kartu dan tampil di alamat halaman.
export const MEMBER_CODE_RE = /^(AG-\d{4}|\d{4,20})$/;

export function normalizeMemberCode(v: unknown): string {
  return String(v ?? "").trim().toUpperCase();
}

export function isMemberCode(v: unknown): boolean {
  return MEMBER_CODE_RE.test(normalizeMemberCode(v));
}

/** Peminjaman buku: siswa wajib punya NISN di data sekolah. Guru dan
 *  pengelola didaftarkan admin, jadi tidak memakai syarat ini. */
export function mayBorrow(m: { role?: string | null; nisn?: string | null }): boolean {
  return m.role === "admin" || m.role === "librarian" || Boolean(String(m.nisn ?? "").trim());
}
