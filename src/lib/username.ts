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

// Turunan username dari nama lengkap untuk impor massal: huruf kecil,
// tanpa diakritik, format nama.depan.nama.belakang (atau satu token bila
// hanya satu kata). Karakter selain huruf/angka diubah menjadi titik,
// titik berlebih diringkas, dan apostrof dibuang. Bila hasilnya tidak
// valid, pemanggil memakai awalan "siswa".
export function deriveUsernameBase(fullName: string): string {
  const cleaned = String(fullName ?? "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/['']/g, "")
    .replace(/[^a-z0-9]+/g, ".").replace(/\.+/g, ".").replace(/^\.|\.$/g, "");
  if (!cleaned) return "";
  const parts = cleaned.split(".");
  if (parts.length === 1) return parts[0];
  return `${parts[0]}.${parts[parts.length - 1]}`;
}

// Perbandingan nama untuk verifikasi klaim kode AG-xxxx: normalisasi
// huruf kecil, tanpa diakritik, spasi ganda diringkas. Mencegah
// pengambilalihan profil oleh penebak kode — penyerang yang menebak
// kode 4 digit tetap harus mengetahui ejaan nama pemiliknya.
export function normalizeName(raw: unknown): string {
  return String(raw ?? "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")

    .toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}
export function namesMatch(a: unknown, b: unknown): boolean {
  const na = normalizeName(a); const nb = normalizeName(b);
  return na.length > 0 && na === nb;
}

// Username unik di dalam himpunan yang sudah dipakai: bila bentrok,
// ditambah angka 2, 3, dst. Tidak mengubah himpunan pemanggil.
export function uniqueUsername(base: string, taken: Set<string>): string {
  const start = isValidUsername(base) ? base : "siswa";
  if (!taken.has(start)) return start;
  for (let n = 2; n <= 9999; n++) {
    const candidate = `${start}${n}`;
    if (candidate.length <= 30 && !taken.has(candidate)) return candidate;
  }
  return `${start}${Date.now() % 100000}`;
}
