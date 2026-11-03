-- Perpustakaan Digital — migration 009: cabut tulis langsung ke loans.
-- Jalankan HANYA setelah versi aplikasi yang memanggil process_loan_transaction
-- (migration 008) sudah aktif dan smoke test peminjaman/pengembalian lulus.
-- Migration ini sengaja dipisah dari 008 agar rollout tidak memutus versi lama.

drop policy if exists "loans_staff_write" on public.loans;
drop policy if exists "loans_staff_insert" on public.loans;
drop policy if exists "loans_staff_update" on public.loans;
revoke insert, update, delete on table public.loans from public, anon, authenticated;
