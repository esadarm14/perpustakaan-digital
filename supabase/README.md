# Supabase — Perpustakaan Digital

Ikuti [panduan deploy](../../DEPLOY.md) untuk konfigurasi lengkap. Jangan gunakan instruksi lama yang hanya menjalankan migrasi 001 dan seed.

## Urutan migrasi

1. `001_init.sql` — skema awal dan RLS. **Belum aman untuk produksi jika berdiri sendiri.**
2. `002_seed_example.sql` — opsional, hanya untuk data demo; jangan jalankan untuk data produksi nyata.
3. `003_username.sql`
4. `004_member_details.sql`
5. `005_card_validity.sql`
6. `005b_backfill_card_validity.sql`
7. Deploy kode aplikasi dengan validasi server-side terbaru untuk klaim profil.
8. `006_harden_rls.sql` — **wajib sebelum aplikasi dibuka ke pengguna**; menghapus policy `profiles_claim` yang dapat dipakai untuk mengubah peran melalui Supabase langsung.
9. `007_activity_presence.sql` — kolom aktivitas dan kehadiran.
10. `008_activation_and_circulation.sql` — token undangan sekali pakai, rate-limit lintas instance, dan RPC transaksi pinjam/kembali. Uji pada database nonproduksi terlebih dahulu.
11. Deploy aplikasi yang memanggil RPC baru; baru setelah smoke test berhasil, jalankan `009_lock_down_loan_writes.sql` untuk mencabut insert/update langsung ke tabel loans.

Jangan membuka aplikasi ke pengguna sebelum migrasi `006_harden_rls.sql` selesai dan verifikasi query `pg_policies` memastikan policy `profiles_claim` sudah tidak ada. Jalankan migrasi hanya pada proyek Supabase yang benar. Migration `009` sengaja dipisahkan agar versi aplikasi lama tetap dapat mencatat sirkulasi selama rollout; jangan menjalankannya sebelum aplikasi baru aktif.

## Secret

Jangan menyalin service-role key ke repo atau browser. Simpan hanya sebagai environment variable server `SUPABASE_SERVICE_ROLE_KEY` di deployment yang dipercaya.
