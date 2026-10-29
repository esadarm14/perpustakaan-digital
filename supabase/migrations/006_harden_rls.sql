-- Perpustakaan Digital — migration 006: pengerasan RLS (hasil audit keamanan 2026-10-29).
-- JANGAN dijalankan lewat kode; jalankan sekali di Supabase SQL Editor
-- proyek yang dipakai, SETELAH migration 005. Urutan penting: deploy
-- dulu kode aplikasi yang memuat perbaikan /api/claim (commit audit),
-- BARU jalankan migrasi ini — karena penghapusan policy profiles_claim
-- di bawah mengasumsikan klaim sudah lewat service-role di API.
--
-- 1) HAPUS policy "profiles_claim" (KRITIS).
--    Policy lama: for update using (user_id is null) with check
--    (user_id = auth.uid()). Karena anon key Supabase bersifat publik,
--    setiap pengguna yang sudah login bisa memanggil PostgREST langsung
--    dan mengupdate KOLOM APA PUN pada baris user_id null — WITH CHECK
--    hanya memeriksa user_id, sehingga penyerang bisa:
--      a) menaikkan role-nya sendiri menjadi 'admin' (eskalasi hak akses),
--      b) mengklaim profil milik sekolah lain (lintas sekolah).
--    Setelah dihapus, satu-satunya jalan klaim adalah POST /api/claim
--    yang memakai service-role dengan validasi kode + nama + sekolah.
drop policy if exists "profiles_claim" on profiles;

-- 2) books_staff_update: tambah WITH CHECK agar staf tidak bisa
--    memindahkan buku ke sekolah lain lewat update school_id langsung
--    (sebelumnya hanya USING yang diperiksa, baris baru tidak).
drop policy if exists "books_staff_update" on books;
create policy "books_staff_update" on books for update
  using (school_id = public.current_school_id() and public.current_role() in ('admin','librarian'))
  with check (school_id = public.current_school_id() and public.current_role() in ('admin','librarian'));

-- 3) loans_staff_write dulunya FOR ALL (termasuk DELETE): tidak ada fitur
--    aplikasi yang menghapus loans, jadi hak hapus langsung dicabut
--    (defense in depth). Dipecah menjadi insert + update saja.
drop policy if exists "loans_staff_write" on loans;
create policy "loans_staff_insert" on loans for insert
  with check (school_id = public.current_school_id() and public.current_role() in ('admin','librarian'));
create policy "loans_staff_update" on loans for update
  using (school_id = public.current_school_id() and public.current_role() in ('admin','librarian'))
  with check (school_id = public.current_school_id() and public.current_role() in ('admin','librarian'));
