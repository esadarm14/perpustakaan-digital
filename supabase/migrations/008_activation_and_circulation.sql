-- Perpustakaan Digital — migration 008: undangan aktivasi dan transaksi sirkulasi atomik.
-- Jalankan hanya setelah meninjau dan menguji di lingkungan nonproduksi.
-- Tidak ada bagian migrasi ini yang dijalankan otomatis oleh aplikasi.

-- Undangan menyimpan hash saja. Token asli dibuat oleh endpoint staf dan
-- hanya dikirim satu kali kepada staf untuk disampaikan secara privat.
create table if not exists public.activation_invites (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  consumed_by uuid
);
create index if not exists activation_invites_expiry_idx
  on public.activation_invites (expires_at);

-- Bucket rate-limit berada di Postgres, bukan memori proses Next.js.
-- Fingerprint sudah di-HMAC dengan secret server; alamat IP mentah tidak disimpan.
create table if not exists public.activation_rate_limits (
  fingerprint text primary key check (fingerprint ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null,
  attempt_count integer not null check (attempt_count > 0)
);
create index if not exists activation_rate_limits_window_idx
  on public.activation_rate_limits (window_started_at);

alter table public.activation_invites enable row level security;
alter table public.activation_rate_limits enable row level security;
-- Hanya endpoint server yang lebih dulu mengotorisasi staf atau membatasi
-- percobaan boleh menyentuh tabel ini. Tidak ada akses langsung dari browser.
revoke all on table public.activation_invites from public, anon, authenticated;
revoke all on table public.activation_rate_limits from public, anon, authenticated;
grant select, insert, update, delete on table public.activation_invites to service_role;
grant select, insert, update, delete on table public.activation_rate_limits to service_role;

-- Siapkan invariants sebelum fungsi transaksi dipakai. Migrasi berhenti bila
-- stok lama tidak konsisten; jangan menutupi masalah data saat penerapan.
do $$
begin
  if exists (
    select 1 from public.books where available < 0 or available > copies limit 1
  ) then
    raise exception 'Migration 008 dihentikan: ada buku dengan available di luar 0..copies. Perbaiki stok lama sebelum mengulang migrasi.';
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.books'::regclass and conname = 'books_available_lte_copies'
  ) then
    alter table public.books
      add constraint books_available_lte_copies check (available >= 0 and available <= copies);
  end if;
end $$;

-- Jaga aturan satu pinjaman aktif per pasangan buku/anggota. Jika data lama
-- memiliki duplikat aktif, pembuatan index akan gagal dan perlu dibersihkan
-- secara eksplisit sebelum migrasi diulang.
create unique index if not exists loans_one_open_per_member_book_idx
  on public.loans (school_id, book_id, member_id)
  where status = 'dipinjam';

-- Rate limit atomik per fingerprint IP. Batas awal API: 20 percobaan / 15 menit.
-- Upsert mengunci baris pada konflik, sehingga seluruh instance server berbagi
-- penghitung dan permintaan bersamaan tidak bisa melewati batas.
create or replace function public.consume_activation_attempt(
  p_fingerprint text,
  p_limit integer default 20,
  p_window_seconds integer default 900
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_window interval;
  v_started timestamptz;
  v_count integer;
  v_retry integer;
begin
  if p_fingerprint is null or p_fingerprint !~ '^[0-9a-f]{64}$'
     or p_limit is null or p_limit < 1 or p_window_seconds is null or p_window_seconds < 1 then
    return jsonb_build_object('allowed', false, 'retry_after_seconds', p_window_seconds);
  end if;
  v_window := make_interval(secs => p_window_seconds);

  -- Pembersihan opportunistik kecil agar fingerprint lama tidak menumpuk.
  if mod(abs(hashtext(p_fingerprint)::bigint), 100) = 0 then
    delete from public.activation_rate_limits
      where window_started_at < v_now - interval '2 days';
  end if;

  insert into public.activation_rate_limits (fingerprint, window_started_at, attempt_count)
  values (p_fingerprint, v_now, 1)
  on conflict (fingerprint) do update set
    window_started_at = case
      when public.activation_rate_limits.window_started_at + v_window <= v_now then v_now
      else public.activation_rate_limits.window_started_at
    end,
    attempt_count = case
      when public.activation_rate_limits.window_started_at + v_window <= v_now then 1
      else public.activation_rate_limits.attempt_count + 1
    end
  returning window_started_at, attempt_count into v_started, v_count;

  if v_count <= p_limit then
    return jsonb_build_object('allowed', true, 'retry_after_seconds', 0);
  end if;
  v_retry := greatest(1, ceil(extract(epoch from (v_started + v_window - v_now)))::integer);
  return jsonb_build_object('allowed', false, 'retry_after_seconds', v_retry);
end;
$$;
revoke all on function public.consume_activation_attempt(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_activation_attempt(text, integer, integer) to service_role;

-- Menautkan user Auth ke profil dan mengonsumsi undangan dalam transaksi
-- PostgreSQL yang sama. Pembuatan user Auth terjadi sebelum pemanggilan RPC;
-- bila RPC kalah balapan, route server menghapus user Auth yang baru dibuat.
create or replace function public.consume_activation_invite(
  p_token_hash text,
  p_user_id uuid,
  p_nisn text,
  p_username_base text
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_profile record;
  v_base text;
  v_username text;
  v_suffix integer := 2;
  v_rows integer;
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$'
     or p_user_id is null or coalesce(trim(p_nisn), '') = '' then
    return jsonb_build_object('ok', false, 'code', 'invalid_invitation');
  end if;

  select i.id as invite_id, p.id as profile_id, p.school_id, p.full_name,
         p.member_code, p.role, p.user_id
    into v_profile
    from public.activation_invites i
    join public.profiles p on p.id = i.profile_id and p.school_id = i.school_id
   where i.token_hash = p_token_hash
     and i.consumed_at is null
     and i.expires_at > clock_timestamp()
     and p.user_id is null
     and p.role = 'member'
     and p.nisn = p_nisn
   for update of i, p;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'invalid_invitation');
  end if;

  -- Mengunci pemilihan username per sekolah agar dua aktivasi paralel tidak
  -- memilih username sama. Indeks unik profiles_school_username_idx tetap
  -- menjadi lapisan perlindungan terakhir.
  perform pg_advisory_xact_lock(hashtext(v_profile.school_id::text));
  v_base := lower(coalesce(p_username_base, ''));
  v_base := regexp_replace(v_base, '[^a-z0-9._-]', '', 'g');
  if length(v_base) < 3 then v_base := 'siswa'; end if;
  v_base := left(v_base, 30);
  v_username := v_base;
  while exists (
    select 1 from public.profiles p
     where p.school_id = v_profile.school_id and p.username = v_username
  ) loop
    v_username := left(v_base, 30 - length(v_suffix::text)) || v_suffix::text;
    v_suffix := v_suffix + 1;
    if v_suffix > 100000 then
      raise exception 'Tidak dapat menetapkan username unik untuk aktivasi.';
    end if;
  end loop;

  update public.activation_invites
     set consumed_at = clock_timestamp(), consumed_by = p_user_id
   where id = v_profile.invite_id and consumed_at is null;
  get diagnostics v_rows = row_count;
  if v_rows <> 1 then
    raise exception 'Undangan berubah saat aktivasi; transaksi dibatalkan.';
  end if;

  update public.profiles
     set user_id = p_user_id, username = v_username
   where id = v_profile.profile_id and user_id is null;
  get diagnostics v_rows = row_count;
  if v_rows <> 1 then
    raise exception 'Profil berubah saat aktivasi; transaksi dibatalkan.';
  end if;

  return jsonb_build_object(
    'ok', true,
    'profile_id', v_profile.profile_id,
    'school_id', v_profile.school_id,
    'full_name', v_profile.full_name,
    'member_code', v_profile.member_code,
    'username', v_username
  );
end;
$$;
revoke all on function public.consume_activation_invite(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.consume_activation_invite(text, uuid, text, text) to service_role;

-- Satu peminjaman atau pengembalian = satu transaksi database. Lock buku
-- menserialkan sirkulasi buku itu; lock profil mencegah perubahan identitas
-- saat pemrosesan. Aktivitas dicatat dalam transaksi yang sama.
create or replace function public.process_loan_transaction(
  p_school_id uuid,
  p_book_id uuid,
  p_member_id uuid,
  p_action text,
  p_actor_id uuid,
  p_today date default null
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_book record;
  v_member record;
  v_actor record;
  v_loan public.loans%rowtype;
  v_status text;
  v_available integer;
  v_details text;
  v_action text;
begin
  if p_action not in ('borrow', 'return') then
    return jsonb_build_object('ok', false, 'code', 'invalid_action');
  end if;

  select id, full_name, role into v_actor
    from public.profiles
   where id = p_actor_id and school_id = p_school_id
     and role in ('admin', 'librarian');
  if not found then
    return jsonb_build_object('ok', false, 'code', 'not_authorized');
  end if;

  select id, school_id, code, title, copies, available
    into v_book
    from public.books
   where id = p_book_id and school_id = p_school_id
   for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  select id, school_id, full_name, member_code, role, card_valid_until
    into v_member
    from public.profiles
   where id = p_member_id and school_id = p_school_id
   for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;

  if p_action = 'borrow' then
    if v_member.card_valid_until is not null
       and v_member.card_valid_until < coalesce(p_today, (v_now at time zone 'Asia/Jakarta')::date) then
      return jsonb_build_object('ok', false, 'code', 'card_expired');
    end if;
    if v_book.available <= 0 then
      return jsonb_build_object('ok', false, 'code', 'no_copies');
    end if;
    if exists (
      select 1 from public.loans l
       where l.school_id = p_school_id and l.book_id = p_book_id
         and l.member_id = p_member_id and l.status = 'dipinjam'
    ) then
      return jsonb_build_object('ok', false, 'code', 'already_borrowed');
    end if;

    insert into public.loans (school_id, book_id, member_id, borrowed_at, due_at, status)
    values (p_school_id, p_book_id, p_member_id, v_now, v_now + interval '14 days', 'dipinjam')
    returning * into v_loan;
    update public.books set available = available - 1
     where id = p_book_id and school_id = p_school_id and available > 0
     returning available into v_available;
    if not found then
      raise exception 'Stok buku berubah sebelum transaksi selesai.';
    end if;
    v_action := 'loan.create';
    v_details := format('Mencatat peminjaman: "%s" (%s) oleh %s (%s)',
      v_book.title, v_book.code, v_member.full_name, v_member.member_code);
  else
    select * into v_loan
      from public.loans
     where school_id = p_school_id and book_id = p_book_id
       and member_id = p_member_id and status = 'dipinjam'
     order by borrowed_at asc
     limit 1
     for update;
    if not found then
      return jsonb_build_object('ok', false, 'code', 'no_open_loan');
    end if;

    v_status := case when v_loan.due_at < v_now then 'terlambat' else 'dikembalikan' end;
    update public.loans
       set returned_at = v_now, status = v_status
     where id = v_loan.id
     returning * into v_loan;
    -- Jangan pernah membuat available melebihi jumlah eksemplar; ini juga
    -- memulihkan ke nilai valid bila data stok lama pernah menyimpang.
    update public.books
       set available = least(copies, available + 1)
     where id = p_book_id and school_id = p_school_id
     returning available into v_available;
    v_action := 'loan.return';
    v_details := format('Mengembalikan buku: "%s" (%s) oleh %s (%s)%s',
      v_book.title, v_book.code, v_member.full_name, v_member.member_code,
      case when v_status = 'terlambat' then ' — terlambat' else '' end);
  end if;

  insert into public.activity_logs (
    school_id, actor_id, actor_name, actor_role, action, entity, entity_id, details
  ) values (
    p_school_id, p_actor_id, v_actor.full_name, v_actor.role,
    v_action, 'loans', v_loan.id, v_details
  );

  return jsonb_build_object(
    'ok', true,
    'action', p_action,
    'loan', to_jsonb(v_loan),
    'book_title', v_book.title,
    'book_code', v_book.code,
    'member_name', v_member.full_name,
    'member_code', v_member.member_code,
    'late', (v_loan.status = 'terlambat')
  );
end;
$$;
revoke all on function public.process_loan_transaction(uuid, uuid, uuid, text, uuid, date) from public, anon, authenticated;
grant execute on function public.process_loan_transaction(uuid, uuid, uuid, text, uuid, date) to service_role;
