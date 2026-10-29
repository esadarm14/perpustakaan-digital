import { notFound } from "next/navigation";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import { createServerSupabase } from "@/lib/supabase/server";

// Profil & riwayat anggota dari data nyata Supabase, bukan data contoh.
// Keamanan berlapis: (1) RLS Supabase — Anggota hanya bisa membaca profil
// dan loans miliknya sendiri, staf hanya sekolahnya sendiri; (2) cek
// eksplisit di sini — Anggota yang membuka kode orang lain hanya
// menerima pesan penolakan, tanpa membocorkan apakah kode itu ada.
export default async function ProfilAnggota({ params }: { params: { code: string } }) {
  const sb = createServerSupabase();
  if (!sb) {
    return (<><p><Link href="/anggota">← Daftar anggota</Link></p><h1>Profil Anggota</h1><ConfigBanner />
      <div className="card"><p>Supabase belum dikonfigurasi, jadi profil nyata belum bisa ditampilkan.</p></div></>);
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
  const code = params.code.toUpperCase();
  if (me.role === "member" && me.member_code !== code) {
    return (<><p><Link href="/anggota">← Daftar anggota</Link></p><h1>Profil Anggota</h1><ConfigBanner />
      <div className="card"><p>Anda hanya bisa melihat profil dan riwayat Anda sendiri.</p></div></>);
  }
  const { data: m } = await sb.from("profiles").select("*").eq("member_code", code).eq("school_id", me.school_id).single();
  if (!m) return notFound();
  const { data: loans } = await sb.from("loans").select("*, books(title)").eq("member_id", m.id).eq("school_id", me.school_id).order("borrowed_at", { ascending: false });
  const history = loans ?? [];
  const borrowed = history.filter((l) => l.status === "dipinjam").length;
  const returned = history.filter((l) => l.status === "dikembalikan").length;
  const late = history.filter((l) => l.status === "terlambat").length;
  return (<><p><Link href="/anggota">← Daftar anggota</Link></p><h1>{m.full_name}</h1><ConfigBanner />
    <div className="card"><p><strong>Kode anggota:</strong> {m.member_code} · <strong>Kelas:</strong> {m.class_name || "—"} · <strong>Peran:</strong> {m.role}</p>
      <p><strong>Ringkasan:</strong> {history.length} peminjaman · {borrowed} sedang dipinjam · {returned} dikembalikan · {late} terlambat</p></div>
    <div className="card"><h2>Riwayat peminjaman</h2>{history.length === 0 ? <p>Belum ada peminjaman.</p> : <table><thead><tr><th>Buku</th><th>Pinjam</th><th>Jatuh tempo</th><th>Status</th></tr></thead><tbody>{history.map((l) => <tr key={l.id}><td>{(l.books as { title?: string } | null)?.title ?? "—"}</td><td>{l.borrowed_at}</td><td>{l.due_at}</td><td>{l.status}</td></tr>)}</tbody></table>}</div>
  </>);
}
