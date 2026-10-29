-- Perpustakaan Digital — backfill 005b: isi masa berlaku kartu untuk
-- anggota siswa yang sudah ada (diimpor sebelum migrasi 005).
-- JALANKAN SETELAH 005_card_validity.sql, sekali saja, di SQL Editor.
-- Aman diulang: hanya mengisi yang card_valid_until-nya masih NULL.
--
-- Aturan (sama seperti kode aplikasi): tahun berakhir = tahun berjalan
-- + (7 - angka kelas) = tahun kelulusan, berlaku hingga 31 Desember.
-- Contoh tahun berjalan 2026: I->2032, II->2031, III->2030, IV->2029,
-- V->2028, VI->2027. Hanya untuk role 'member' dengan kelas Romawi valid;
-- guru/admin (tanpa kelas) dibiarkan NULL = tanpa masa berlaku.
update profiles
set card_valid_until = make_date(
  extract(year from now())::int + (7 - case class_name
    when 'I' then 1 when 'II' then 2 when 'III' then 3
    when 'IV' then 4 when 'V' then 5 when 'VI' then 6
  end),
  12, 31
)
where role = 'member'
  and class_name in ('I','II','III','IV','V','VI')
  and card_valid_until is null;
