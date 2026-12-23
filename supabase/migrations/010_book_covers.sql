-- 010_book_covers.sql — foto sampul buku.
--
-- 1. Kolom books.cover_url menyimpan URL publik foto sampul. Null berarti
--    buku memakai sampul otomatis (warna + judul) seperti sebelumnya.
-- 2. Bucket Storage "book-covers" bersifat PUBLIK untuk dibaca, sehingga
--    gambar bisa tampil di katalog tanpa login tambahan. Sampul buku bukan
--    data pribadi.
--    Tidak ada kebijakan tulis untuk anon/authenticated: unggah dan hapus
--    hanya lewat server (service role) setelah server memeriksa peran
--    admin/pustakawan, jenis file, dan ukurannya.
--
-- Aman dijalankan ulang (idempotent) dan tidak mengubah data lama.

alter table public.books add column if not exists cover_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('book-covers', 'book-covers', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
