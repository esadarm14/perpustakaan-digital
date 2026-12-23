import Link from "next/link";
import SignOutButton from "@/components/SignOutButton";
import ConfigBanner from "@/components/ConfigBanner";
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
    return (<><h1>Profil Saya</h1><ConfigBanner />
      <div className="card"><p>Profil Anda belum ditautkan. <Link href="/lengkapi-profil">Lengkapi data diri</Link> dulu (atau <Link href="/klaim">klaim kode anggota AG-xxxx</Link> bila admin sudah memberikannya).</p>
      <p><Link href="/">← Beranda</Link></p></div></>);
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
  const total = history.length;
  const active = history.filter((l) => l.status === "dipinjam").length;
  const returned = history.filter((l) => l.status === "dikembalikan").length;
  const late = history.filter((l) => l.status === "terlambat").length;
  return (<><h1>Profil Saya</h1><ConfigBanner />
    <div className="card"><h2 style={{ marginTop: 0 }}>{me.full_name}</h2>
      <p><strong>Kode anggota:</strong> {me.member_code}</p>
      <p><strong>Peran:</strong> {ROLE_LABEL[me.role] ?? me.role}</p>
      <p><strong>Kelas:</strong> {me.class_name || "—"}</p>
      <p><strong>Sekolah:</strong> {school?.name ?? "—"}</p>
      {/* Email sintetis internal (username@login.perpustakaan.local) TIDAK
          PERNAH ditampilkan ke pengguna — untuk akun username tampilkan
          username-nya; email asli (mis. Google) boleh tampil apa adanya. */}
      <p><strong>{String(user.email ?? "").endsWith(`@${USERNAME_DOMAIN}`) ? "Username" : "Email akun"}:</strong>{" "}
        {String(user.email ?? "").endsWith(`@${USERNAME_DOMAIN}`) ? (me.username || "—") : (user.email ?? "—")}</p>
      <p>
        <Link href="/">← Beranda</Link>
      </p>
      {!isMember && (
        <div className="profile-tools">
          <p className="muted" style={{ margin: "0 0 8px" }}>Alat pengelola yang jarang dipakai:</p>
          <p style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: 0 }}>
            <Link href="/pengaturan" className="btn secondary" style={{ textDecoration: "none" }}>Pengaturan sekolah</Link>
            {isAdmin && <Link href="/aktivitas" className="btn secondary" style={{ textDecoration: "none" }}>Riwayat aktivitas</Link>}
            {isAdmin && <Link href="/anggota#tambah-admin" className="btn secondary" style={{ textDecoration: "none" }}>Tambah admin / pustakawan</Link>}
          </p>
        </div>
      )}
    </div>
    <div className="card"><h2 style={{ marginTop: 0 }}>Akun</h2>
      <p className="muted">Sesi saat ini selalu ditutup dulu sebelum beralih: "Keluar" menutup sesi dan membuka halaman masuk; "Ganti akun" menutup sesi lalu Anda bisa masuk dengan akun lain (misalnya akun siswa lain atau akun admin).</p>
      <p style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Link href="/ganti-password" className="btn secondary" style={{ textDecoration: "none" }}>Ganti kata sandi →</Link>
      </p>
      <p style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <SignOutButton label="Keluar" className="secondary" />
        <SignOutButton label="Ganti akun →" />
      </p>
    </div>
    {isMember ? (<>
      <div className="card"><h2 style={{ marginTop: 0 }}>Ringkasan peminjaman saya</h2>
        <p>{total} peminjaman · {active} sedang dipinjam · {returned} dikembalikan · {late} terlambat</p></div>
      <div className="card"><h2 style={{ marginTop: 0 }}>Riwayat peminjaman saya</h2>
        {history.length === 0 ? <p>Belum ada peminjaman.</p> : <table><thead><tr><th>Buku</th><th>Pinjam</th><th>Jatuh tempo</th><th>Status</th></tr></thead>
        <tbody>{history.map((l) => <tr key={l.id}><td>{l.books?.title ?? "—"}</td><td>{l.borrowed_at}</td><td>{l.due_at}</td><td>{l.status}</td></tr>)}</tbody></table>}
        <p><Link href="/untukku">Lihat rekomendasi untukku →</Link></p></div>
    </>) : (<>
      <div className="card"><h2 style={{ marginTop: 0 }}>Ringkasan sekolah</h2>
        <p>{memberCount} anggota terdaftar · {bookCount} judul buku di katalog sekolah ini.</p>
        <p className="muted">Data personal anggota lain tidak ditampilkan di halaman ini; daftar dan profil anggota ada di halaman Anggota untuk pengelola.</p>
        <p><Link href="/anggota">Kelola anggota →</Link> · <Link href="/laporan">Lihat laporan →</Link></p></div>
    </>)}
  </>);
}
