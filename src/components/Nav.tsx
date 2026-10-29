import Link from "next/link";
import { createServerSupabase } from "@/lib/supabase/server";
import type { Role } from "@/lib/types";
import BottomNav, { type NavItem } from "./BottomNav";

// Navigasi berbasis peran SERVER: peran dibaca dari tabel profiles lewat
// sesi Supabase, bukan dari pilihan login di client dan bukan dari cookie
// yang bisa diubah pengguna. API tetap menegakkan peran di server;
// navigasi ini hanya menyembunyikan menu yang tidak relevan.
// Tampilan mengikuti Material 3: top app bar di desktop, navigation bar
// bawah di HP (destinasi utama + sheet "Lainnya" untuk sisanya).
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
  const beranda: NavItem = { label: "Beranda", href: "/", icon: "home" };
  const katalog: NavItem = { label: "Katalog", href: "/katalog", icon: "katalog" };
  let primary: NavItem[] = [beranda, katalog];
  let secondary: NavItem[] = [];
  let all: NavItem[] = [beranda, katalog];
  if (staff) {
    primary = [beranda, katalog, { label: "Sirkulasi", href: "/sirkulasi", icon: "sirkulasi" }, { label: "Anggota", href: "/anggota", icon: "anggota" }];
    secondary = [
      { label: "Impor", href: "/impor", icon: "impor" },
      { label: "Pindai ISBN", href: "/pindai", icon: "pindai" },
      { label: "Untukku", href: "/untukku", icon: "untukku" },
      { label: "Laporan", href: "/laporan", icon: "laporan" },
      { label: "Pengaturan", href: "/pengaturan", icon: "pengaturan" },
    ];
    // Entri "Tambah Admin" hanya untuk Admin (bukan Pustakawan), karena
    // hanya Admin yang boleh POST /api/members di server. Di desktop ia
    // muncul di navigasi atas (lewat `all`), di HP ia muncul di sheet
    // "Lainnya" (lewat `secondary`). Tujuannya form di /anggota.
    if (role === "admin") {
      secondary.unshift({ label: "Tambah Admin", href: "/anggota#tambah-admin", icon: "tambah" });
    }
    all = [...primary, ...secondary];
  } else if (member) {
    primary = [beranda, katalog, { label: "Untukku", href: "/untukku", icon: "untukku" }];
    all = primary;
  } else {
    primary = [beranda, katalog, { label: "Masuk", href: "/login", icon: "masuk" }];
    all = primary;
  }
  return (
    <>
      <header className="top">
        <Link href="/" className="brand" style={{ textDecoration: "none" }}>
          <span className="brand-mark" aria-hidden="true">▦</span>
          <span className="brand-text">Perpustakaan Digital</span>
        </Link>
        <nav className="desktop-nav" aria-label="Navigasi utama">
          {all.map((item) => <Link key={item.href} href={item.href}>{item.label}</Link>)}
        </nav>
        <span className="account">
          {linked ? (
            <span>{staff ? "Pengelola" : "Siswa"} · <Link href="/login">Ganti akun</Link></span>
          ) : (
            <span><Link href="/login">Masuk</Link> · <Link href="/klaim">Klaim AG-xxxx</Link></span>
          )}
        </span>
      </header>
      <BottomNav primary={primary} secondary={secondary} />
    </>
  );
}
