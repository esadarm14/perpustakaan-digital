# Perpustakaan Digital

Aplikasi Next.js (App Router + TypeScript) untuk perpustakaan sekolah: katalog, sirkulasi, impor massal, pindai ISBN, rekomendasi, laporan, dan peran Admin / Pustakawan / Anggota. Tampilan bergaya feed (menu samping, kiriman buku, petak sampul) dalam Bahasa Indonesia; token warnanya ada di `src/app/globals.css`.

## Fitur
- **Beranda** — ringkasan ketersediaan. **Katalog** — pencarian menonjol, filter kategori/rak/status.
- **Detail buku** — kode `BK-xxxx`, QR client-side (unduh SVG, cetak label).
- **Anggota** — daftar, profil & riwayat. **Sirkulasi** — pinjam/kembali, jatuh tempo 14 hari.
- **Impor** — CSV/TSV & tempel dari Sheets; pratinjau Baru/Duplikat/Tidak valid (ISBN atau judul+penulis); duplikat tidak disimpan.
- **Pindai ISBN** — input manual + kamera (`BarcodeDetector` bila tersedia), metadata Open Library → fallback Google Books → form cepat.
- **Untukku** — rekomendasi dari riwayat (seri, penulis/kategori favorit, populer di kelas, pilihan pustakawan); hanya buku tersedia & belum pernah dipinjam.
- **Laporan** — tren 12 bulan, kategori, kelas teraktif, buku terpopuler, keterlambatan, perputaran; ekspor JSON/CSV client-side.
- **Pengaturan peran** — matriks peran; penegakan di API routes & Supabase RLS, bukan hanya UI.

## Menjalankan lokal
```bash
npm install
cp .env.example .env.local   # isi nilainya — JANGAN commit .env.local
npm run dev
```
Tanpa kredensial Supabase, aplikasi berjalan dalam **mode demo** (data contoh, tulis dinonaktifkan) dan build tidak crash karena secret yang hilang.

## Deploy
Lihat `DEPLOY.md`. Tidak ada secret di repo ini — semua nilai diisi di dashboard Vercel/Supabase.
