// Username login siswa/admin — JEMBATAN TEKNIS, bukan identitas asli.
// Supabase Auth hanya menerima email sebagai pengenal masuk, sehingga
// username dipetakan ke email sintetis internal di domain yang tidak
// pernah dipakai untuk surat-menyurat dan TIDAK PERNAH ditampilkan ke
// siswa sebagai "email mereka". Yang siswa ketahui dan ketikkan hanyalah
// username + kata sandi. Email sintetis ini tidak boleh dipakai untuk
// mengirim email apa pun, dan kata sandi TIDAK PERNAH disimpan di tabel
// profiles, log, atau respons API mana pun — kata sandi hanya hidup di
// Supabase Auth (ter-hash di sana).
//
// Domain login.perpustakaan.local sengaja memakai TLD .local: ia tidak
// bisa menerima email dari internet, sehingga akun-akun ini tidak bisa
// dipakai untuk reset kata sandi lewat email. Bila suatu hari siswa
// memerlukan reset lewat email, admin harus menautkan email asli siswa
// ke akun itu lewat dasbor Supabase, bukan lewat fitur ini.
export const USERNAME_DOMAIN = "login.perpustakaan.local";

const USERNAME_RE = /^[a-z0-9._-]{3,30}$/;

export function normalizeUsername(raw: unknown): string {
  return String(raw ?? "").trim().toLowerCase();
}

export function isValidUsername(username: string): boolean {
  return USERNAME_RE.test(username);
}

export function syntheticEmail(username: string): string {
  return `${username}@${USERNAME_DOMAIN}`;
}
