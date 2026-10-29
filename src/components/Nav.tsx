import Link from "next/link";
import { createServerSupabase } from "@/lib/supabase/server";
import type { Role } from "@/lib/types";

// Navigasi berbasis peran SERVER: peran dibaca dari tabel profiles lewat
// sesi Supabase, bukan dari pilihan login di client dan bukan dari cookie
// yang bisa diubah pengguna. API tetap menegakkan peran di server;
// navigasi ini hanya menyembunyikan menu yang tidak relevan.
export default async function Nav() {
  let role: Role | null = null;
  let linked = false;
  const sb = createServerSupabase();
  if (sb) {
    const { data: { user } } = await sb.auth.getUser();
    if (user) {
      const { data: profile } = await sb.from("profiles").select("role").eq("user_id", user.id).single();
      if (profile) { role = profile.role as Role; linked = true; }
    }
  }
  const staff = role === "admin" || role === "librarian";
  const member = role === "member";
  const links: [string, string][] = [["Beranda", "/"], ["Katalog", "/katalog"]];
  if (staff) {
    links.push(
      ["Anggota", "/anggota"], ["Sirkulasi", "/sirkulasi"], ["Impor", "/impor"],
      ["Pindai ISBN", "/pindai"], ["Untukku", "/untukku"], ["Laporan", "/laporan"], ["Pengaturan", "/pengaturan"],
    );
  } else if (member) {
    links.push(["Untukku", "/untukku"]);
  }
  return (
    <header className="top">
      <Link href="/" style={{ fontWeight: 800, fontSize: 18 }}>📚 Perpustakaan Digital</Link>
      <nav>{links.map(([l, h]) => <Link key={h} href={h}>{l}</Link>)}</nav>
      <span style={{ marginLeft: "auto", fontSize: 13 }}>
        {linked ? (
          <span>{staff ? "Pengelola" : "Siswa"} · <Link href="/login">Ganti akun</Link></span>
        ) : (
          <span><Link href="/login">Masuk</Link> · <Link href="/klaim">Klaim AG-xxxx</Link></span>
        )}
      </span>
    </header>
  );
}
