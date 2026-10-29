-- SEED CONTOH SAJA — bukan data nyata. Hapus / ganti setelah sekolah dibuat.
-- Cara pakai: ganti 'Sekolah Contoh' bila perlu, jalankan, lalu catat id sekolah
-- untuk membuat profil admin pertama lewat Supabase Auth + klaim AG-xxxx.
insert into schools (name) values ('Sekolah Contoh') on conflict do nothing;

-- Contoh buku (kode BK-xxxx). Baris ini aman diulang? Tidak — jalankan sekali saja,
-- atau hapus dulu bila ingin mengulang seed.
insert into books (school_id, code, title, author, publisher, isbn, series, category, shelf, copies, available, librarian_pick)
select id, 'BK-0001', 'Petualangan di Perpustakaan Ajaib', 'Contoh Penulis A', 'Penerbit Contoh', '9780000000001', 'Seri Perpustakaan', 'Fiksi', 'Rak A1', 3, 2, true from schools where name = 'Sekolah Contoh'
union all select id, 'BK-0002', 'Sains Seru untuk Anak', 'Contoh Penulis B', 'Penerbit Contoh', '9780000000003', null, 'Sains', 'Rak B2', 2, 0, false from schools where name = 'Sekolah Contoh';

-- Contoh anggota (user_id NULL = belum diklaim; siswa menautkan lewat /klaim).
insert into profiles (school_id, role, member_code, full_name, class_name)
select id, 'member', 'AG-0001', 'Siswa Contoh Satu', '5A' from schools where name = 'Sekolah Contoh';
