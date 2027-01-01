import { notFound } from "next/navigation";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import Icon from "@/components/Icon";
import ProfileHeader from "@/components/ProfileHeader";
import StatusBadge from "@/components/StatusBadge";
import ResetPasswordButton from "@/components/ResetPasswordButton";
import { createServerSupabase } from "@/lib/supabase/server";
import { formatTanggal, statusEfektif } from "@/lib/format";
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
  const history = (loans ?? []).map((l) => ({ ...l, status: statusEfektif(l) }));
  const active = history.filter((l) => l.status !== "dikembalikan").length;
  const late = history.filter((l) => l.status === "terlambat").length;
  return (<>
    {isStaff && <Link href="/anggota" className="back-link"><Icon name="panah-kiri" size={18} /> Daftar anggota</Link>}
    <ConfigBanner />
    <ProfileHeader name={m.full_name} badge={ROLES[m.role as keyof typeof ROLES] ?? m.role}
      stats={[{ value: history.length, label: "peminjaman" }, { value: active, label: "sedang dipinjam" }, { value: late, label: "terlambat", late: true }]}>
      <p><strong>{school?.name ?? "—"}</strong></p>
      <p>{m.class_name ? `Kelas ${m.class_name}, kode` : "Kode"} anggota {m.member_code}</p>
      {m.username && <p className="muted">Username {m.username}</p>}
      {me.role === "admin" && <p className="muted">Untuk mengubah data, pilih Ubah pada baris anggota ini di <Link href="/anggota">daftar anggota</Link>.</p>}
    </ProfileHeader>

    <section className="profile-tabs" aria-labelledby="riwayat"><h2 id="riwayat">Riwayat peminjaman</h2>
      {history.length === 0 ? <p>Belum ada peminjaman.</p> : <table><thead><tr><th>Buku</th><th>Pinjam</th><th>Jatuh tempo</th><th>Status</th></tr></thead><tbody>{history.map((l) => <tr key={l.id}><td>{(l.books as { title?: string } | null)?.title ?? "—"}</td><td data-label="Pinjam">{formatTanggal(l.borrowed_at)}</td><td data-label="Jatuh tempo">{formatTanggal(l.due_at)}</td><td><StatusBadge status={l.status} /></td></tr>)}</tbody></table>}
    </section>

    {/* Data lengkap — HANYA untuk staf (admin/pustakawan). Keamanan tetap
        berlapis: RLS Supabase membatasi baca profil ke sekolah sendiri,
        dan anggota yang membuka kode orang lain sudah ditolak di atas. */}
    {isStaff && (<div className="card"><h2>Data lengkap</h2>
      <dl className="meta-grid">
        <div><dt>{m.role === "member" ? "NISN" : "NIK"}</dt><dd>{m.nisn || "—"}</dd></div>
        <div><dt>Tanggal lahir</dt><dd>{tglID(m.birth_date)}</dd></div>
        <div><dt>Jenis kelamin</dt><dd>{m.gender || "—"}</dd></div>
        <div><dt>Orang tua/wali</dt><dd>{m.parent_name || "—"}</dd></div>
        <div><dt>Masa kartu</dt><dd>{m.card_valid_until ? `Berlaku s.d. ${tglID(m.card_valid_until)}` : "Tidak dibatasi"}</dd></div>
      </dl>
    </div>)}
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
  </>);
}
