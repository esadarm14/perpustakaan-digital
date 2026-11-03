-- Perpustakaan Digital — migration 001: skema awal + RLS
-- Ikuti supabase/README.md untuk urutan migrasi lengkap. 001 sendiri belum
-- aman untuk produksi: migration 006 wajib diterapkan sebelum aplikasi dibuka.
-- Isolasi per sekolah: hampir semua tabel punya school_id dan kebijakan
-- membandingkan school_id baris dengan school_id profil pengguna saat ini.
create extension if not exists pgcrypto;

create table if not exists schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique, -- null sampai siswa mengklaim kode AG-xxxx
  school_id uuid not null references schools(id) on delete cascade,
  role text not null check (role in ('admin','librarian','member')),
  member_code text not null check (member_code ~ '^AG-[0-9]{4}$'),
  full_name text not null,
  class_name text default '',
  created_at timestamptz not null default now(),
  unique (school_id, member_code)
);

create table if not exists books (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  code text not null check (code ~ '^BK-[0-9]{4}$'),
  title text not null, author text not null, publisher text,
  isbn text, series text, category text not null default 'Umum', shelf text not null default '-',
  copies int not null default 1 check (copies >= 0),
  available int not null default 1 check (available >= 0),
  librarian_pick boolean not null default false,
  created_at timestamptz not null default now(),
  unique (school_id, code)
);
create index if not exists books_school_isbn_idx on books(school_id, isbn);
create index if not exists books_school_title_author_idx on books(school_id, title, author);

create table if not exists loans (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  book_id uuid not null references books(id) on delete restrict,
  member_id uuid not null references profiles(id) on delete restrict,
  borrowed_at timestamptz not null default now(),
  due_at timestamptz not null,
  returned_at timestamptz,
  status text not null check (status in ('dipinjam','dikembalikan','terlambat')) default 'dipinjam',
  created_at timestamptz not null default now()
);
create index if not exists loans_school_member_idx on loans(school_id, member_id);
create index if not exists loans_school_book_idx on loans(school_id, book_id);

create table if not exists activity_logs (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references schools(id) on delete cascade,
  actor_id uuid references profiles(id) on delete set null,
  action text not null, entity text not null, entity_id uuid,
  created_at timestamptz not null default now()
);

-- Helper: profil & peran pengguna saat ini (berdasarkan auth.uid()).
create or replace function public.current_profile() returns profiles
language sql stable security definer set search_path = public as $$
  select * from profiles where user_id = auth.uid() limit 1;
$$;
create or replace function public.current_school_id() returns uuid
language sql stable security definer set search_path = public as $$
  select school_id from profiles where user_id = auth.uid() limit 1;
$$;
create or replace function public.current_role() returns text
language sql stable security definer set search_path = public as $$
  select role from profiles where user_id = auth.uid() limit 1;
$$;

alter table schools enable row level security;
alter table profiles enable row level security;
alter table books enable row level security;
alter table loans enable row level security;
alter table activity_logs enable row level security;

-- SCHOOLS: hanya dibaca bila profil pengguna ada di sekolah itu.
create policy "schools_read_own" on schools for select using (id = public.current_school_id());
create policy "schools_admin_write" on schools for all using (id = public.current_school_id() and public.current_role() = 'admin');

-- PROFILES: siswa hanya baris miliknya sendiri; staf (admin/pustakawan)
-- hanya profil di school_id yang sama.
create policy "profiles_self" on profiles for select using (user_id = auth.uid() or (school_id = public.current_school_id() and public.current_role() in ('admin','librarian')));
create policy "profiles_admin_write" on profiles for all using (school_id = public.current_school_id() and public.current_role() = 'admin');
-- Policy klaim sementara untuk kompatibilitas saat bootstrap. Jangan buka
-- aplikasi ke pengguna sebelum migration 006 menghapus policy ini; bila tetap
-- ada, pengguna dapat mengubah kolom profil lain saat mengklaim baris kosong.
create policy "profiles_claim" on profiles for update using (user_id is null) with check (user_id = auth.uid());

-- BOOKS: semua peran di sekolah yang sama boleh baca katalog.
create policy "books_read_own_school" on books for select using (school_id = public.current_school_id());
create policy "books_staff_write" on books for insert with check (school_id = public.current_school_id() and public.current_role() in ('admin','librarian'));
create policy "books_staff_update" on books for update using (school_id = public.current_school_id() and public.current_role() in ('admin','librarian'));
-- Hapus hanya admin (pustakawan ditolak di sini DAN di API).
create policy "books_admin_delete" on books for delete using (school_id = public.current_school_id() and public.current_role() = 'admin');

-- LOANS: siswa hanya loans miliknya sendiri (member_id = profilnya);
-- staf hanya loans di school_id yang sama.
create policy "loans_read" on loans for select using (
  school_id = public.current_school_id() and (public.current_role() in ('admin','librarian') or member_id = (select id from profiles where user_id = auth.uid() limit 1))
);
create policy "loans_staff_write" on loans for all using (school_id = public.current_school_id() and public.current_role() in ('admin','librarian'));

-- ACTIVITY_LOGS: hanya staf sekolah yang sama yang boleh baca; tulis via staf.
create policy "logs_staff_read" on activity_logs for select using (school_id = public.current_school_id() and public.current_role() in ('admin','librarian'));
create policy "logs_staff_write" on activity_logs for insert with check (school_id = public.current_school_id() and public.current_role() in ('admin','librarian'));
