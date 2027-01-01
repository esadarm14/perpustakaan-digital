import Link from "next/link";
import { createServerSupabase } from "@/lib/supabase/server";
import type { Role } from "@/lib/types";
import { initials } from "@/lib/format";
import Brand from "./Brand";
import { BottomNavLinks, SideNavLinks, type NavItem } from "./NavLinks";

// Navigasi berbasis peran SERVER: peran dibaca dari tabel profiles lewat
// sesi Supabase, bukan dari pilihan login di client dan bukan dari cookie
// yang bisa diubah pengguna.
const PROFILE_ROLE_LABEL: Record<Role, string> = {
  admin: "Admin Perpustakaan",
  librarian: "Pustakawan",
  member: "Siswa",
};

export default async function Nav() {
  let role: Role | null = null;
  let linked = false;
  let guest = false;
  let profileName = "";
  const sb = await createServerSupabase();
  if (sb) {
    const { data: { user } } = await sb.auth.getUser();
    if (user) {
      const { data: profile } = await sb.from("profiles").select("role, full_name").eq("user_id", user.id).single();
      if (profile) { role = profile.role as Role; linked = true; profileName = profile.full_name ?? ""; }
      else guest = true;
    }
  }
  const staff = role === "admin" || role === "librarian";
  const member = role === "member";
  const beranda: NavItem = { label: "Beranda", href: "/", icon: "home" };
  const katalog: NavItem = { label: "Katalog", href: "/katalog", icon: "katalog" };
  let primary: NavItem[] = [beranda, katalog];
  if (staff) {
    // Sengaja hanya 5 menu tanpa "Lainnya" agar pengelola tidak bingung.
    // Halaman yang jarang dipakai tetap ada, tetapi dibuka dari tempat yang
    // berkaitan: Pindai ISBN & Impor dari tombol di Katalog, Aktivitas dari
    // Laporan, Pengaturan & Tambah Admin dari halaman Profil.
    primary = [
      beranda,
      katalog,
      { label: "Peminjaman", href: "/sirkulasi", icon: "sirkulasi" },
      { label: "Anggota", href: "/anggota", icon: "anggota" },
      { label: "Laporan", href: "/laporan", icon: "laporan" },
    ];
  } else if (member) {
    primary = [beranda, katalog, { label: "Untukku", href: "/untukku", icon: "untukku" }];
  } else if (guest) {
    primary = [beranda, katalog, { label: "Profil", href: "/profil", icon: "kartu" }];
  } else {
    primary = [beranda, katalog, { label: "Masuk", href: "/login", icon: "masuk" }];
  }

  return (
    <>
      <header className="side">
        <Brand />
        <nav className="side-nav" aria-label="Navigasi utama"><SideNavLinks items={primary} /></nav>
        <div className="side-bottom">
          {linked && role && (
            <Link href="/profil" className="side-link" title="Profil" aria-label={`Profil ${profileName || "pengguna"}`}>
              <span className="avatar" aria-hidden="true">{initials(profileName)}</span>
              <span className="side-profile"><b>{profileName || "Pengguna"}</b><small>{PROFILE_ROLE_LABEL[role]}</small></span>
            </Link>
          )}
        </div>
      </header>
      <header className="topbar">
        <Brand />
        <span className="topbar-actions">
          {linked && role && (
            <Link href="/profil" className="icon-link" aria-label={`Profil ${profileName || "pengguna"}`}>
              <span className="avatar" aria-hidden="true">{initials(profileName)}</span>
            </Link>
          )}
        </span>
      </header>
      <BottomNavLinks items={primary} />
    </>
  );
}
