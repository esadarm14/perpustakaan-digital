// Aturan login siswa memakai NISN. Modul murni (tanpa I/O) agar bisa diuji
// dengan `node --test` tanpa Supabase.
//
// Alur yang disepakati sekolah:
//  - Admin mengisi data siswa beserta NISN-nya.
//  - Siswa masuk dengan NISN + kata sandi awal sekolah. Akun Supabase Auth
//    dibuat otomatis saat siswa pertama kali masuk.
//  - Siswa dapat mengganti kata sandinya sendiri.
//  - Bila lupa, guru/pustakawan mengembalikan kata sandi ke kata sandi awal.

export const DEFAULT_STUDENT_PASSWORD = "12345678";

// NISN resmi 10 digit; rentang dilonggarkan agar data lama/impor yang
// formatnya sedikit berbeda tetap bisa dipakai. Hanya angka.
const NISN_PATTERN = /^[0-9]{4,20}$/;

export function normalizeNisn(raw) {
  return String(raw ?? "").replace(/[\s.-]/g, "").trim();
}

export function isValidNisn(nisn) {
  return typeof nisn === "string" && NISN_PATTERN.test(nisn);
}

// Email sintetis internal untuk akun siswa yang dibuat lewat login NISN.
// Memakai id profil (UUID) sehingga unik dan tidak berubah walau NISN atau
// nama diperbaiki admin. Domain .local tidak pernah menerima email.
export function studentLoginEmail(profileId) {
  const id = String(profileId ?? "").toLowerCase();
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new TypeError("Id profil tidak valid.");
  return `siswa-${id}@login.perpustakaan.local`;
}

export function loginRateLimitFingerprint(ipAddress, pepper, createHmac) {
  if (!pepper || typeof pepper !== "string") throw new TypeError("Server pepper tidak tersedia.");
  const normalizedIp = String(ipAddress ?? "unknown").trim().toLowerCase() || "unknown";
  return createHmac("sha256", pepper).update(`nisn-login-ip:${normalizedIp}`, "utf8").digest("hex");
}
