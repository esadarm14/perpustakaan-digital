import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import SafeImage from "@/components/SafeImage";
import { DEMO_BOOKS, DEMO_LOANS, bookStatus } from "@/lib/data";
export default function Home() {
  const total = DEMO_BOOKS.length; const tersedia = DEMO_BOOKS.filter((b) => bookStatus(b) === "tersedia").length;
  const dipinjam = DEMO_LOANS.filter((l) => l.status === "dipinjam").length; const terlambat = DEMO_LOANS.filter((l) => l.status === "terlambat").length;
  return (<>
    <section className="card hero">
      <div className="scene-3d"><SafeImage src="/images/hero-perpustakaan.webp" alt="Ruang perpustakaan sekolah yang terang dengan rak-rak buku dan meja baca" width={1200} height={630} priority className="hero-img" /></div>
      <div className="hero-body">
        <h1>Selamat datang di Perpustakaan Digital</h1>
        <p className="muted">Cari, pinjam, dan temukan buku berikutnya — untuk seluruh sekolah.</p>
      </div>
    </section>
    <ConfigBanner />
    <div className="grid">
      <div className="card"><div className="stat">{total}</div><div>Judul di katalog</div></div>
      <div className="card"><div className="stat">{tersedia}</div><div>Judul tersedia</div></div>
      <div className="card"><div className="stat">{dipinjam}</div><div>Sedang dipinjam</div></div>
      <div className="card"><div className="stat">{terlambat}</div><div>Terlambat dikembalikan</div></div>
    </div>
    <div className="grid">
      <article className="card img-card">
        <div className="scene-3d"><SafeImage src="/images/sudut-baca.webp" alt="Sudut baca yang nyaman dengan kursi dan lampu baca di dekat rak buku" width={800} height={450} className="img-card-img" /></div>
        <div className="img-card-body">
          <h2>Sudut Baca</h2>
          <p className="muted">Tempat nyaman untuk mulai membaca.</p>
          <p><Link className="btn" href="/katalog">Jelajahi Katalog →</Link></p>
        </div>
      </article>
      <article className="card img-card">
        <div className="scene-3d"><SafeImage src="/images/tumpukan-buku.webp" alt="Tumpukan buku-buku berwarna di atas meja perpustakaan" width={800} height={450} className="img-card-img" /></div>
        <div className="img-card-body">
          <h2>Mulai dari Tumpukan Berikutnya</h2>
          <p className="muted">Lihat rekomendasi buku yang cocok untukmu.</p>
          <p><Link className="btn secondary" href="/untukku">Rekomendasi Untukku</Link></p>
        </div>
      </article>
    </div>
    <div className="card">
      <h2>Cari buku</h2>
      <p><Link className="btn" href="/katalog">Buka Katalog →</Link> <Link className="btn secondary" href="/untukku">Rekomendasi Untukku</Link></p>
      <p className="muted">Data ringkasan di atas memakai data contoh saat Supabase belum dikonfigurasi; setelah konfigurasi, API server mengambil data per sekolah (school_id).</p>
    </div>
  </>);
}
