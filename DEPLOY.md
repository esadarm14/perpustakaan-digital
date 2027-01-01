# Deploy — Perpustakaan Digital

> Dokumen ini hanya berisi nama environment variable. Nilainya diisi di dashboard Vercel / Supabase, bukan di repo dan bukan di file ini.

## 1. Siapkan proyek Supabase

1. Gunakan proyek Supabase perpustakaan yang sudah ada.
2. Jalankan migrasi `001_init.sql`, `003_username.sql`, `004_member_details.sql`, `005_card_validity.sql`, dan `005b_backfill_card_validity.sql` secara berurutan. Semuanya berada di `supabase/migrations`.
3. `002_seed_example.sql` hanya untuk data contoh/demo; jangan jalankan pada database produksi yang berisi data nyata.
4. Pastikan kode endpoint `/api/claim` yang memvalidasi klaim profil sudah dideploy.
5. Jalankan `006_harden_rls.sql`, lalu pastikan policy lama `profiles_claim` tidak ada. Pemeriksaan baca-saja:

   ```sql
   select policyname from pg_policies
   where schemaname = 'public' and tablename = 'profiles'
     and policyname = 'profiles_claim';
   ```

   Hasil harus kosong. `books_staff_update` juga harus memiliki `WITH CHECK`; pastikan RLS aktif pada seluruh tabel `public`.
6. Jalankan `007_activity_presence.sql` untuk kolom aktivitas dan kehadiran.
7. Uji `008_activation_and_circulation.sql` di database nonproduksi. Pastikan tidak ada stok di luar `0..copies` atau pinjaman aktif ganda sebelum migrasi.
8. Pada produksi, jalankan migration 008 **sebelum merge/deploy kode baru**. Versi lama tetap dapat menulis pinjaman selama tahap ini. Setelah aplikasi baru aktif dan smoke test sirkulasi berhasil, jalankan `009_lock_down_loan_writes.sql` untuk mencabut tulis langsung ke tabel pinjaman.

Buat akun admin pertama melalui Authentication, lalu buat/tautkan baris `profiles` dengan peran `admin` melalui prosedur admin yang aman.

## 2. Hubungkan repo GitHub yang sudah ada

1. Gunakan repo GitHub proyek ini yang sudah ada. **Jangan membuat repo baru** untuk melanjutkan proyek.
2. Di Vercel, impor atau hubungkan repo yang sama ke proyek deployment yang sudah ada; jangan membuat proyek/repo duplikat bila tidak diperlukan. Framework terdeteksi otomatis (`vercel.json` sudah berisi `"framework": "nextjs"`).

## 3. Isi environment variable di Vercel

Vercel → Project → Settings → Environment Variables. Nama yang dibutuhkan:

| Nama | Di mana dipakai | Catatan |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Client & server | URL proyek Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client & server | Anon key, dibatasi oleh RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server saja** | Jangan beri awalan `NEXT_PUBLIC_`; jangan pernah menaruhnya di kode client. |

Pastikan runtime Node.js deployment menggunakan **Node 22 atau lebih baru**, sesuai kebutuhan versi Supabase JavaScript yang dikunci proyek.

Di Supabase → Authentication → URL Configuration, izinkan redirect pemulihan ke `https://perpustakaan-digital-roan-one.vercel.app/auth/callback?next=password-reset` (tambahkan domain produksi lain bila digunakan). Uji reset hanya dengan akun yang punya email yang benar-benar dapat diakses.

## 4. Deploy & verifikasi

1. Deploy dari repo yang sama.
2. Uji beranda → katalog → login → aktivasi dengan token → sirkulasi pinjam/kembali.
3. Uji “Lupa kata sandi” menggunakan alamat email yang dapat diakses, lalu pastikan tautannya membuka `/ganti-password`.
4. Uji pemindai ISBN dan pastikan browser mengizinkan akses kamera.
5. Jika halaman menampilkan banner “Mode demo — Supabase belum dikonfigurasi”, periksa variabel `NEXT_PUBLIC_*`, lalu redeploy setelah environment diperbaiki.

## Catatan keamanan dan operasional

- `.env.local` tidak pernah di-commit (lihat `.gitignore`).
- Migrasi `006_harden_rls.sql` wajib diverifikasi sebelum produksi.
- Aktivasi mandiri memerlukan token acak sekali pakai yang disimpan sebagai hash, berlaku 7 hari, dan rate-limit Postgres 20 percobaan per 15 menit per fingerprint IP. Sampaikan token melalui kanal privat.
- Pinjam/kembali memakai RPC transaksi database. Jangan jalankan migration 009 sebelum aplikasi baru yang memanggil RPC 008 aktif.
- Akun username tanpa email pemulihan tidak dapat menerima reset mandiri; reset harus dilakukan administrator setelah verifikasi identitas. Email sintetis `.local` bukan inbox.
- Masa simpan data yang ditulis pada halaman kebijakan privasi adalah maksimal 12 bulan setelah keanggotaan berakhir untuk profil dan 2 tahun setelah pengembalian untuk riwayat pinjaman. Retensi backup masih belum dikonfirmasi.
- Tes otomatis: `npm test` menjalankan unit test, dan integration test PostgreSQL memakai database lokal disposable bernama `perpustakaan_test`. Jangan arahkan `TEST_DATABASE_URL` ke produksi.

## Masuk dengan Google

Siapa pun yang masuk dengan Google tanpa profil anggota menjadi **tamu**: hanya bisa melihat katalog. Meminjam hanya untuk siswa yang punya NISN.

1. Google Cloud Console: buat OAuth Client ID jenis **Web application**. Isi *Authorized redirect URI* dengan Callback URL yang tampil di Supabase, **Authentication > Providers > Google**.
2. Salin Client ID dan Client Secret ke halaman Supabase itu, lalu aktifkan. Jangan simpan Client Secret di repo.
3. Supabase, **Authentication > URL Configuration**: tambahkan `https://ALAMAT-SITUS/auth/callback` ke *Redirect URLs*.
4. Google Cloud, layar persetujuan OAuth: ubah status ke **In production** agar orang di luar daftar penguji bisa masuk.
5. Opsional: bila tabel `schools` berisi lebih dari satu sekolah, isi `CATALOG_SCHOOL_ID` di Vercel dengan id sekolah yang katalognya dibuka untuk tamu.
