import Link from "next/link";
import SafeImage from "./SafeImage";

// Logo DigiLit: gambar buku + tulisan asli (bukan gambar), supaya tetap
// terbaca di mode gelap.
export default function Brand() {
  return (
    <Link href="/" className="brand" aria-label="DigiLit Perpustakaan Digital, ke beranda">
      <SafeImage src="/logo-mark.png" alt="" width={38} height={38} priority className="brand-mark" />
      <span className="brand-word"><strong>DigiLit</strong><span>Perpustakaan Digital</span></span>
    </Link>
  );
}
