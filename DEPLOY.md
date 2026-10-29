# Deploy — Perpustakaan Digital

> Dokumen ini hanya berisi NAMA environment variable. Nilainya diisi di dashboard
> Vercel / Supabase, **bukan di repo dan bukan di file ini**.

## 1. Buat proyek Supabase bernama `perpustakaan digital`
1. Di dashboard Supabase: New project → nama `perpustakaan digital`.
2. Buka SQL Editor, jalankan `supabase/migrations/001_init.sql`, lalu `supabase/migrations/002_seed_example.sql` (seed contoh — hapus/ganti untuk data nyata).
3. Buat akun admin pertama di Authentication, lalu buat/tautkan baris `profiles` (role `admin`) untuk akun itu.

## 2. Hubungkan repo GitHub
1. Push repo ini ke GitHub (di luar scaffold ini — scaffold ini tidak melakukan push).
2. Di Vercel: New Project → Import dari GitHub → pilih repo ini. Framework terdeteksi otomatis (`vercel.json` sudah berisi `"framework": "nextjs"`).

## 3. Isi environment variable di Vercel
Vercel → Project → Settings → Environment Variables. Hanya tiga nama ini yang dibutuhkan:

| Nama | Di mana dipakai | Catatan |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Client & server | URL proyek Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client & server | Anon key (aman untuk client, dilindungi RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server saja** | Jangan beri awalan `NEXT_PUBLIC_`. Hanya dipakai API server bila diperlukan; jangan pernah menaruhnya di kode client. |

## 4. Deploy & verifikasi
1. Deploy di Vercel, buka URL deploy, cek: Beranda → Katalog → login → klaim `AG-xxxx` → Sirkulasi.
2. Bila halaman menampilkan banner “Mode demo — Supabase belum dikonfigurasi”, berarti salah satu dari dua variabel `NEXT_PUBLIC_*` belum terisi / deployment belum memakai env terbaru — perbaiki di dashboard, lalu redeploy.

## Catatan keamanan
- `.env.local` tidak pernah di-commit (lihat `.gitignore`).
- RLS aktif di semua tabel; siswa hanya melihat baris miliknya sendiri dan katalog sekolahnya; pustakawan tidak bisa menghapus data atau mengubah pengaturan penting.
