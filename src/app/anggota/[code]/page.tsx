import { notFound } from "next/navigation";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import ResetPasswordButton from "@/components/ResetPasswordButton";
import { createServerSupabase } from "@/lib/supabase/server";
import { ROLES } from "@/lib/types";

const BULAN_ID = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
// "YYYY-MM-DD" -> "31 Desember 2032" (tanpa pergeseran zona waktu).
function tglID(s?: string | null): string {
  if (!s) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (!m) return s;
  const bulan = BULAN_ID[parseInt(m[2], 10) - 1] ?? m[2];
  return `${parseInt(m[3], 10)} ${bulan} ${m[1]}`;
}

// Profil & riwayat anggota dari data nyata Supabase, bukan data contoh.
// Keamanan berlapis: (1) RLS Supabase — Anggota hanya bisa membaca profil
// dan loans miliknya sendiri, staf hanya sekolahnya sendiri; (2) cek
// eksplisit di sini — Anggota yang membuka kode orang lain hanya
// menerima pesan penolakan, tanpa membocorkan apakah kode itu ada.
export default async function ProfilAnggota({ params }: { params: Promise<{ code: string }> }) {
  const { code: routeCode } = await params;
  const sb = await createServerSupabase();
  if (!sb) {
    return (<><p><Link href="/anggota">← Daftar anggota</Link></p><h1>Profil Anggota</h1><ConfigBanner />
      <div className="card"><p>Profil belum tersedia karena aplikasi masih dalam mode demo.</p></div></>);
  }
  const { data: { user } } = await sb.auth.getUser();
  if (!user) {
    return (<><p><Link href="/anggota">← Daftar anggota</Link></p><h1>Profil Anggota</h1><ConfigBanner />
      <div className="card"><p>Silakan <Link href="/login">masuk</Link> dulu untuk melihat profil anggota.</p></div></>);
  }
  const { data: me } = await sb.from("profiles").select("*").eq("user_id", user.id).single();
  if (!me) {
    return (<><p><Link href="/anggota">← Daftar anggota</Link></p><h1>Profil Anggota</h1><ConfigBanner />
      <div className="card"><p>Profil Anda belum ditautkan. <Link href="/klaim">Klaim kode anggota AG-xxxx</Link> dulu.</p></div></>);
  }
  const code = routeCode.toUpperCase();
  if (me.role === "member" && me.member_code !== code) {
    return (<><p><Link href="/anggota">← Daftar anggota</Link></p><h1>Profil Anggota</h1><ConfigBanner />
      <div className="card"><p>Anda hanya bisa melihat profil dan riwayat Anda sendiri.</p></div></>);
  }
  const { data: m } = await sb.from("profiles").select("*").eq("member_code", code).eq("school_id", me.school_id).single();
  if (!m) return notFound();
  const { data: school } = await sb.from("schools").select("name").eq("id", me.school_id).single();
  const isStaff = me.role === "admin" || me.role === "librarian";
  const { data: loans } = await sb.from("loans").select("*, books(title)").eq("member_id", m.id).eq("school_id", me.school_id).order("borrowed_at", { ascending: false });
  const history = loans ?? [];
  const borrowed = history.filter((l) => l.status === "dipinjam").length;
  const returned = history.filter((l) => l.status === "dikembalikan").length;
  const late = history.filter((l) => l.status === "terlambat").length;
  return (<><p><Link href="/anggota">← Daftar anggota</Link></p><h1>{m.full_name}</h1><ConfigBanner />
    {/* Data lengkap — HANYA untuk staf (admin/pustakawan). Keamanan tetap
        berlapis: RLS Supabase membatasi baca profil ke sekolah sendiri,
        dan anggota yang membuka kode orang lain sudah ditolak di atas. */}
    {isStaff ? (<div className="card"><h2 style={{ marginTop: 0 }}>Data lengkap</h2>
      <table><tbody>
        <tr><th>Nama lengkap</th><td>{m.full_name}</td></tr>
        <tr><th>Kode anggota</th><td>{m.member_code}</td></tr>
        <tr><th>Username</th><td>{m.username || "—"}</td></tr>
        <tr><th>Peran</th><td>{ROLES[m.role as keyof typeof ROLES] ?? m.role}</td></tr>
        <tr><th>Kelas</th><td>{m.class_name || "—"}</td></tr>
        <tr><th>NISN (siswa) / NIK (guru)</th><td>{m.nisn || "—"}</td></tr>
        <tr><th>Tanggal lahir</th><td>{tglID(m.birth_date)}</td></tr>
        <tr><th>Jenis kelamin</th><td>{m.gender || "—"}</td></tr>
        <tr><th>Nama orang tua/wali</th><td>{m.parent_name || "—"}</td></tr>
        <tr><th>Masa berlaku kartu</th><td>{m.card_valid_until ? `Berlaku s.d. ${tglID(m.card_valid_until)}` : "Tidak dibatasi"}</td></tr>
        <tr><th>Sekolah</th><td>{school?.name ?? "—"}</td></tr>
      </tbody></table>
      <p>
        <strong>Ringkasan:</strong> {history.length} peminjaman · {borrowed} sedang dipinjam · {returned} dikembalikan · {late} terlambat
      </p>
      {me.role === "admin" && (<p>
        <Link href="/anggota" className="btn secondary" style={{ textDecoration: "none" }}>Ubah data anggota →</Link>
        <span className="muted" style={{ marginLeft: 12 }}>Klik tombol "Ubah" pada baris anggota ini di halaman Anggota.</span>
      </p>)}
    </div>) : (<div className="card"><h2 style={{ marginTop: 0 }}>Data saya</h2>
      <p><strong>Kode anggota:</strong> {m.member_code} · <strong>Kelas:</strong> {m.class_name || "—"} · <strong>Peran:</strong> {ROLES[m.role as keyof typeof ROLES] ?? m.role}</p>
      {m.username && <p><strong>Username:</strong> {m.username}</p>}
      <p><strong>Ringkasan:</strong> {history.length} peminjaman · {borrowed} sedang dipinjam · {returned} dikembalikan · {late} terlambat</p></div>)}
    {isStaff && m.role === "member" && (<div className="card">
      <h2>Akses masuk siswa</h2>
      <p className="muted">
        {!m.nisn
          ? "NISN siswa ini belum diisi, jadi ia belum bisa masuk. Isi NISN lewat tombol Ubah di halaman Anggota."
          : m.user_id
            ? `Siswa masuk dengan NISN ${m.nisn}. Bila ia lupa kata sandi, kembalikan ke kata sandi awal sekolah, lalu minta ia menggantinya setelah masuk.`
            : `Siswa ini belum pernah masuk. Ia bisa langsung masuk dengan NISN ${m.nisn} dan kata sandi awal sekolah.`}
      </p>
      {m.user_id && <ResetPasswordButton profileId={m.id} name={m.full_name} />}
    </div>)}
    <div className="card"><h2>Riwayat peminjaman</h2>{history.length === 0 ? <p>Belum ada peminjaman.</p> : <table><thead><tr><th>Buku</th><th>Pinjam</th><th>Jatuh tempo</th><th>Status</th></tr></thead><tbody>{history.map((l) => <tr key={l.id}><td>{(l.books as { title?: string } | null)?.title ?? "—"}</td><td>{l.borrowed_at}</td><td>{l.due_at}</td><td>{l.status}</td></tr>)}</tbody></table>}</div>
  </>);
}
