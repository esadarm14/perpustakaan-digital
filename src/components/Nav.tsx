import Link from "next/link";
export default function Nav() {
  const links = [
    ["Beranda", "/"], ["Katalog", "/katalog"], ["Anggota", "/anggota"], ["Sirkulasi", "/sirkulasi"],
    ["Impor", "/impor"], ["Pindai ISBN", "/pindai"], ["Untukku", "/untukku"], ["Laporan", "/laporan"], ["Pengaturan", "/pengaturan"],
  ] as const;
  return (
    <header className="top">
      <Link href="/" style={{ fontWeight: 800, fontSize: 18 }}>📚 Perpustakaan Digital</Link>
      <nav>{links.map(([l, h]) => <Link key={h} href={h}>{l}</Link>)}</nav>
      <span style={{ marginLeft: "auto", fontSize: 13 }}><Link href="/login">Masuk</Link> · <Link href="/klaim">Klaim AG-xxxx</Link></span>
    </header>
  );
}
