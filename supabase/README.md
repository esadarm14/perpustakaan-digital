# Supabase — Perpustakaan Digital

1. Buat proyek Supabase bernama **perpustakaan digital**.
2. Jalankan `supabase/migrations/001_init.sql` lalu `002_seed_example.sql` di SQL Editor (urutan penting).
3. Di Supabase Auth, buat akun admin pertama, lalu buat baris `profiles` untuk akun itu (role `admin`, kode `AG-xxxx` khusus staf, atau tautkan lewat klaim).
4. Jangan pernah menyalin service-role key ke repo — hanya di dashboard Vercel sebagai environment variable server.
