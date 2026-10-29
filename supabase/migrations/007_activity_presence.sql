-- Migration 007 — Riwayat aktivitas admin & status online.
-- Dijalankan manual lewat SQL Editor Supabase (tidak ada tracking migrasi
-- otomatis di proyek ini).
--
-- 1. activity_logs.details      : ringkasan aksi berbahasa Indonesia
--    (tanpa kata sandi, tanpa email sintetis internal).
-- 2. activity_logs.actor_name   : nama admin saat aksi terjadi
--    (denormalisasi — actor_id sudah ON DELETE SET NULL, jadi nama tetap
--    terbaca walau profil adminnya dihapus).
-- 3. activity_logs.actor_role   : peran saat aksi terjadi
--    ("admin" / "librarian" / "member").
-- 4. profiles.last_seen_at      : heartbeat kehadiran; diisi server setiap
--    request terautentikasi. Halaman /aktivitas menganggap "Online" bila
--    last_seen_at <= 5 menit yang lalu.

alter table activity_logs add column if not exists details text;
alter table activity_logs add column if not exists actor_name text;
alter table activity_logs add column if not exists actor_role text;

alter table profiles add column if not exists last_seen_at timestamptz;

create index if not exists activity_logs_school_time_idx
  on activity_logs (school_id, created_at desc);
