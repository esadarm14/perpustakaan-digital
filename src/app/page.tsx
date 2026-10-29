import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import { DEMO_BOOKS, DEMO_LOANS, bookStatus } from "@/lib/data";
export default function Home() {
  const total = DEMO_BOOKS.length; const tersedia = DEMO_BOOKS.filter((b) => bookStatus(b) === "tersedia").length;
  const dipinjam = DEMO_LOANS.filter((l) => l.status === "dipinjam").length; const terlambat = DEMO_LOANS.filter((l) => l.status === "terlambat").length;
  return (<>
    <h1>Selamat datang di Perpustakaan Digital</h1>
    <p className="muted">Cari, pinjam, dan temukan buku berikutnya — untuk seluruh sekolah.</p>
    <ConfigBanner />
    <div className="grid">
      <div className="card"><div className="stat">{total}</div><div>Judul di katalog</div></div>
      <div className="card"><div className="stat">{tersedia}</div><div>Judul tersedia</div></div>
      <div className="card"><div className="stat">{dipinjam}</div><div>Sedang dipinjam</div></div>
      <div className="card"><div className="stat">{terlambat}</div><div>Terlambat dikembalikan</div></div>
    </div>
    <div className="card">
      <h2>Cari buku</h2>
      <p><Link className="btn" href="/katalog">Buka Katalog →</Link> <Link className="btn secondary" href="/untukku">Rekomendasi Untukku</Link></p>
      <p className="muted">Data ringkasan di atas memakai data contoh saat Supabase belum dikonfigurasi; setelah konfigurasi, API server mengambil data per sekolah (school_id).</p>
    </div>
  </>);
}
