import Link from "next/link";
import { createServerSupabase } from "@/lib/supabase/server";
import type { Role } from "@/lib/types";
import BottomNav, { type NavItem } from "./BottomNav";
import DesktopMoreMenu from "./DesktopMoreMenu";
import DesktopNavLinks from "./DesktopNavLinks";
import SafeImage from "./SafeImage";
import LogoPixel from "./LogoPixel";
import ThemeToggle from "./ThemeToggle";

// Navigasi berbasis peran SERVER: peran dibaca dari tabel profiles lewat
// sesi Supabase, bukan dari pilihan login di client dan bukan dari cookie
// yang bisa diubah pengguna.
const PROFILE_ROLE_LABEL: Record<Role, string> = {
  admin: "Admin Perpustakaan",
  librarian: "Pustakawan",
  member: "Siswa",
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default async function Nav() {
  let role: Role | null = null;
  let linked = false;
  let profileName = "";
  const sb = await createServerSupabase();
  if (sb) {
    const { data: { user } } = await sb.auth.getUser();
    if (user) {
      const { data: profile } = await sb.from("profiles").select("role, full_name").eq("user_id", user.id).single();
      if (profile) { role = profile.role as Role; linked = true; profileName = profile.full_name ?? ""; }
    }
  }
  const staff = role === "admin" || role === "librarian";
  const member = role === "member";
  const beranda: NavItem = { label: "Beranda", href: "/", icon: "home" };
  const katalog: NavItem = { label: "Katalog", href: "/katalog", icon: "katalog" };
  let primary: NavItem[] = [beranda, katalog];
  let secondary: NavItem[] = [];
  if (staff) {
    primary = [beranda, katalog, { label: "Sirkulasi", href: "/sirkulasi", icon: "sirkulasi" }, { label: "Anggota", href: "/anggota", icon: "anggota" }];
    secondary = [
      { label: "Impor", href: "/impor", icon: "impor" },
      { label: "Pindai ISBN", href: "/pindai", icon: "pindai" },
      { label: "Untukku", href: "/untukku", icon: "untukku" },
      { label: "Laporan", href: "/laporan", icon: "laporan" },
      { label: "Pengaturan", href: "/pengaturan", icon: "pengaturan" },
    ];
    if (role === "admin") {
      secondary.unshift({ label: "Tambah Admin", href: "/anggota#panel-tambah", icon: "tambah" });
      secondary.unshift({ label: "Aktivitas", href: "/aktivitas", icon: "aktivitas" });
    }
  } else if (member) {
    primary = [beranda, katalog, { label: "Untukku", href: "/untukku", icon: "untukku" }];
  } else {
    primary = [beranda, katalog, { label: "Masuk", href: "/login", icon: "masuk" }];
  }

  return (
    <>
      <header className="top">
        <Link href="/" className="brand" style={{ textDecoration: "none" }}>
          <SafeImage src="/logo-digilit.png" alt="Logo Digilit Perpustakaan Digital" width={144} height={55} priority className="brand-logo ill-tema-kaca" />
          <LogoPixel className="ill-tema-blok" />
          <span className="brand-text sr-only">Perpustakaan Digital</span>
        </Link>
        <nav className="desktop-nav" aria-label="Navigasi utama">
          <DesktopNavLinks items={primary} />
          <DesktopMoreMenu items={secondary} />
        </nav>
        <span className="account">
          <ThemeToggle />
          {linked && role ? (
            <Link href="/profil" className="profile-chip" aria-label={`Profil ${profileName || "pengguna"}`}>
              <span className="profile-avatar" aria-hidden="true">{initials(profileName)}</span>
              <span className="profile-text">
                <span className="profile-name">{profileName || "Pengguna"}</span>
                <span className="profile-role">{PROFILE_ROLE_LABEL[role]}</span>
              </span>
            </Link>
          ) : (
            <Link href="/aktivasi" className="nav-activation-link"><span className="hide-sm">Siswa baru?&nbsp;</span>Aktivasi</Link>
          )}
        </span>
      </header>
      <BottomNav primary={primary} secondary={secondary} />
    </>
  );
}
