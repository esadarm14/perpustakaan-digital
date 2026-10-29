-- Perpustakaan Digital — migration 003: username login per sekolah.
-- JANGAN dijalankan lewat kode; jalankan sekali di Supabase SQL Editor
-- proyek yang dipakai, SETELAH migration 001. Tanpa migrasi ini, fitur
-- username + kata sandi yang dibuat admin akan gagal dengan pesan yang
-- menjelaskan bahwa kolom username belum ada (lihat /api/members).
--
-- Username unik PER SEKOLAH (bukan global): dua sekolah berbeda boleh
-- memakai username yang sama, karena pemetaan username -> email sintetis
-- di /api/auth/resolve-username menolak bila ada lebih dari satu profil
-- dengan username yang sama dan meminta login memakai email.
alter table profiles add column if not exists username text;

-- Indeks unik parsial: hanya baris yang punya username yang dijamin unik
-- per sekolah; profil lama tanpa username (null) tidak terpengaruh.
create unique index if not exists profiles_school_username_idx
  on profiles (school_id, username) where username is not null;
