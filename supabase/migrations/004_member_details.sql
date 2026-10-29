-- Perpustakaan Digital — migration 004: detail anggota (identitas dll).
-- JANGAN dijalankan lewat kode; jalankan sekali di Supabase SQL Editor
-- proyek yang dipakai, SETELAH migration 003. Tanpa migrasi ini, impor
-- massal dengan kolom detail akan gagal dengan pesan yang menjelaskan
-- bahwa kolom detail belum ada (lihat /api/members/bulk).
--
-- Kolom nisn: untuk siswa berisi NISN (umumnya 10 digit), untuk guru
-- berisi NIK (16 digit) karena sumber data guru memakai NIK. Nama kolom
-- dipertahankan "nisn" agar konsisten dengan file impor.
-- Kolom birth_date: tanggal lahir (YYYY-MM-DD). Kolom gender: teks
-- "Laki-laki" atau "Perempuan". Kolom parent_name: nama orang tua/wali
-- (untuk siswa; kosong untuk guru karena sumber tidak menyediakannya).
--
-- PRIVASI: kolom-kolom ini hanya terbaca oleh pemilik profil sendiri
-- dan staf sekolah lewat kebijakan profiles_self yang sudah ada
-- (select: user_id = auth.uid() atau staf di sekolah yang sama).
-- Migrasi ini TIDAK mengubah RLS dan TIDAK melonggarkannya.
--
-- YANG SENGAJA TIDAK DISIMPAN: status penerima MBG dan posisi dari
-- file sumber — tidak ada kolom untuk keduanya, dan keduanya tidak
-- boleh ditambahkan ke profil lewat impor.
alter table profiles add column if not exists nisn text;
alter table profiles add column if not exists birth_date date;
alter table profiles add column if not exists gender text;
alter table profiles add column if not exists parent_name text;
