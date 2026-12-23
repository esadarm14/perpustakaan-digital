-- 011: Kode anggota siswa = NISN.
-- Siswa (role member) memakai NISN-nya sebagai kode anggota, sehingga
-- kartu, pencarian, dan peminjaman cukup memakai NISN. Guru/staf tetap
-- AG-xxxx: NIK guru sengaja tidak dipakai sebagai kode karena kode
-- tercetak di kartu dan tampil di alamat halaman.
-- Peminjaman merujuk anggota lewat profiles.id (bukan kode), jadi riwayat
-- pinjam tidak terpengaruh.

alter table public.profiles drop constraint if exists profiles_member_code_check;
alter table public.profiles add constraint profiles_member_code_check
  check (member_code ~ '^(AG-[0-9]{4}|[0-9]{4,20})$');

update public.profiles
   set member_code = nisn
 where role = 'member'
   and nisn ~ '^[0-9]{4,20}$'
   and member_code is distinct from nisn;
