// Aturan foto sampul buku. Modul murni (tanpa I/O) agar bisa diuji dengan
// `node --test` tanpa Supabase.

export const COVER_BUCKET = "book-covers";
export const MAX_COVER_BYTES = 2 * 1024 * 1024; // 2 MB, sama dengan batas bucket

// Jenis file ditentukan dari isi (magic bytes), bukan dari nama file atau
// Content-Type kiriman browser yang bisa dipalsukan.
export function detectImageType(bytes) {
  if (!bytes || bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if (riff === "RIFF" && webp === "WEBP") return "image/webp";
  return null;
}

export function extensionFor(type) {
  return type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
}

// Sampul dari katalog daring (hasil pindai ISBN) hanya boleh diambil dari
// host yang dikenal, agar server tidak bisa disuruh mengunduh alamat lain.
const ALLOWED_SOURCE_HOSTS = new Set(["covers.openlibrary.org", "books.google.com", "books.googleusercontent.com"]);
export function isAllowedCoverSource(raw) {
  let url;
  try { url = new URL(String(raw ?? "")); } catch { return false; }
  // Open Library mengalihkan gambar sampulnya ke server archive.org.
  const host = url.hostname;
  const knownHost = ALLOWED_SOURCE_HOSTS.has(host) || host === "archive.org" || host.endsWith(".archive.org");
  return url.protocol === "https:" && !url.username && !url.password && !url.port && knownHost;
}

// Path objek di bucket: <sekolah>/<buku>/<waktu>.<ext>. Nama baru setiap
// unggah agar cache browser tidak menampilkan foto lama.
export function coverObjectPath(schoolId, bookId, type, now = Date.now()) {
  const safe = (v) => String(v ?? "").toLowerCase().replace(/[^0-9a-z-]/g, "");
  const school = safe(schoolId); const book = safe(bookId);
  if (!school || !book) throw new TypeError("Id sekolah atau buku tidak valid.");
  return `${school}/${book}/${now}.${extensionFor(type)}`;
}

// Kebalikan dari URL publik Supabase Storage → path objek, untuk menghapus
// foto lama. Hanya path di bucket sampul milik sekolah yang sama.
export function coverPathFromPublicUrl(publicUrl, schoolId) {
  const marker = `/storage/v1/object/public/${COVER_BUCKET}/`;
  const s = String(publicUrl ?? "");
  const at = s.indexOf(marker);
  if (at < 0) return null;
  const path = decodeURIComponent(s.slice(at + marker.length).split("?")[0]);
  if (path.includes("..") || !path.startsWith(`${String(schoolId).toLowerCase()}/`)) return null;
  return path;
}
