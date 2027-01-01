import Link from "next/link";
import SignOutButton from "@/components/SignOutButton";
import ConfigBanner from "@/components/ConfigBanner";
import ProfileHeader from "@/components/ProfileHeader";
import StatusBadge from "@/components/StatusBadge";
import { formatTanggal, statusEfektif } from "@/lib/format";
import { createServerSupabase } from "@/lib/supabase/server";
import { USERNAME_DOMAIN } from "@/lib/username";

// Halaman profil pribadi: HANYA data pemilik sesi yang sedang login.
// Keamanan berlapis: (1) RLS Supabase — Anggota hanya bisa membaca profil
// dan loans miliknya sendiri, staf hanya sekolahnya sendiri; (2) halaman
// ini tidak pernah menerima kode anggota orang lain sebagai parameter,
// jadi tidak ada jalan untuk membuka profil orang lain dari sini.
const ROLE_LABEL: Record<string, string> = {
  admin: "Admin Perpustakaan", librarian: "Pustakawan", member: "Siswa",
};
export default async function ProfilSaya() {
  const sb = await createServerSupabase();
  if (!sb) {
    return (<><h1>Profil Saya</h1><ConfigBanner />
      <div className="card"><p>Profil belum tersedia karena aplikasi masih dalam mode demo.</p>
      <p><Link href="/">← Beranda</Link></p></div></>);
  }
  const { data: { user } } = await sb.auth.getUser();
  if (!user) {
    return (<><h1>Profil Saya</h1><ConfigBanner />
      <div className="card"><p>Silakan <Link href="/login">masuk</Link> dulu untuk melihat profil Anda.</p>
      <p><Link href="/">← Beranda</Link></p></div></>);
  }
  const { data: me } = await sb.from("profiles").select("*").eq("user_id", user.id).single();
  if (!me) {
    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    return (<><ConfigBanner />
      <ProfileHeader name={String(meta.full_name ?? meta.name ?? "").trim() || "Tamu"} badge="Tamu" stats={[]}>
        <p className="muted">{user.email}</p>
        <p>Sebagai tamu, kamu bisa melihat katalog buku. Meminjam buku hanya untuk siswa yang punya NISN di sekolah ini.</p>
        <div className="action-row" style={{ marginTop: 16 }}>
          <Link href="/katalog" className="btn">Lihat katalog</Link>
          <Link href="/lengkapi-profil" className="btn secondary">Saya siswa, hubungkan NISN</Link>
          <SignOutButton label="Keluar" className="secondary" />
        </div>
      </ProfileHeader></>);
  }
  // Query independen dijalankan paralel agar halaman tidak menunggu
  // berurutan: sekolah + (riwayat pinjaman siswa ATAU hitungan anggota &
  // buku untuk staf) diambil dalam satu Promise.all.
  const isMember = me.role === "member";
  const isAdmin = me.role === "admin";
  let school: { name?: string | null } | null = null;
  let history: { id: string; borrowed_at: string; due_at: string; returned_at?: string | null; status: string; books?: { title?: string } | null }[] = [];
  let memberCount = 0;
  let bookCount = 0;
  if (isMember) {
    const [schoolRes, loansRes] = await Promise.all([
      sb.from("schools").select("name").eq("id", me.school_id).single(),
      sb.from("loans").select("*, books(title)").eq("member_id", me.id).eq("school_id", me.school_id).order("borrowed_at", { ascending: false }),
    ]);
    school = schoolRes.data;
    history = loansRes.data ?? [];
  } else {
    const [schoolRes, membersRes, booksRes] = await Promise.all([
      sb.from("schools").select("name").eq("id", me.school_id).single(),
      sb.from("profiles").select("id").eq("school_id", me.school_id),
      sb.from("books").select("id").eq("school_id", me.school_id),
    ]);
    school = schoolRes.data;
    memberCount = membersRes.data?.length ?? 0;
    bookCount = booksRes.data?.length ?? 0;
  }
  const rows = history.map((l) => ({ ...l, status: statusEfektif(l) }));
  const returned = rows.filter((l) => l.status === "dikembalikan").length;
  const late = rows.filter((l) => l.status === "terlambat").length;
  // Email sintetis internal (username@login.perpustakaan.local) TIDAK
  // PERNAH ditampilkan ke pengguna — untuk akun username tampilkan
  // username-nya; email asli (mis. Google) boleh tampil apa adanya.
  const email = String(user.email ?? "");
  const akun = email.endsWith(`@${USERNAME_DOMAIN}`) ? (me.username ? `Username ${me.username}` : "") : email;
  return (<><ConfigBanner />
    <ProfileHeader name={me.full_name} badge={ROLE_LABEL[me.role] ?? me.role}
      stats={isMember
        ? [{ value: rows.length, label: "peminjaman" }, { value: rows.length - returned, label: "sedang dipinjam" }, { value: late, label: "terlambat", late: true }]
        : [{ value: bookCount, label: "judul buku" }, { value: memberCount, label: "anggota" }]}>
      <p><strong>{school?.name ?? "—"}</strong></p>
      <p>{me.class_name ? `Kelas ${me.class_name}, kode` : "Kode"} anggota {me.member_code}</p>
      {akun && <p className="muted">{akun}</p>}
      <div className="action-row" style={{ marginTop: 16 }}>
        {isMember && <Link href="/kartu" className="btn secondary">Kartu anggota</Link>}
        <Link href="/ganti-password" className="btn secondary">Ganti kata sandi</Link>
        <SignOutButton label="Keluar" className="secondary" />
      </div>
    </ProfileHeader>

    {isMember ? (
      <section className="profile-tabs" aria-labelledby="riwayat"><h2 id="riwayat">Riwayat peminjaman</h2>
        {rows.length === 0 ? <p>Belum ada peminjaman. <Link href="/untukku">Lihat rekomendasi untukmu</Link></p> : <table><thead><tr><th>Buku</th><th>Pinjam</th><th>Jatuh tempo</th><th>Status</th></tr></thead>
        <tbody>{rows.map((l) => <tr key={l.id}><td>{l.books?.title ?? "—"}</td><td data-label="Pinjam">{formatTanggal(l.borrowed_at)}</td><td data-label="Jatuh tempo">{formatTanggal(l.due_at)}</td><td><StatusBadge status={l.status} /></td></tr>)}</tbody></table>}
      </section>
    ) : (
      <section className="profile-tabs" aria-labelledby="alat"><h2 id="alat">Alat pengelola</h2>
        <div className="action-row">
          <Link href="/anggota" className="btn secondary">Kelola anggota</Link>
          <Link href="/laporan" className="btn secondary">Lihat laporan</Link>
          <Link href="/pengaturan" className="btn secondary">Pengaturan sekolah</Link>
          {isAdmin && <Link href="/aktivitas" className="btn secondary">Riwayat aktivitas</Link>}
          {isAdmin && <Link href="/anggota#tambah-admin" className="btn secondary">Tambah admin / pustakawan</Link>}
        </div>
      </section>
    )}
    <p className="field-hint" style={{ marginTop: 24 }}>Ingin memakai akun lain? Pilih Keluar, lalu masuk dengan akun tersebut.</p>
  </>);
}
