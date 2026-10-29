"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import SafeImage from "@/components/SafeImage";
import type { Book, Loan } from "@/lib/types";

// Beranda memakai data nyata dari API server, bukan data contoh.
// API buku/peminjaman mensyaratkan login (server menegakkan peran), jadi
// pengunjung yang belum login melihat keadaan netral ("—") dengan ajakan
// masuk, bukan angka contoh. Pengguna yang sudah login dan databasenya
// masih kosong melihat 0 yang jujur plus ajakan impor untuk admin.
export default function Home() {
  const [books, setBooks] = useState<Book[] | null>(null);
  const [loans, setLoans] = useState<Loan[] | null>(null);
  const [state, setState] = useState<"loading" | "login" | "ready" | "error">("loading");
  useEffect(() => {
    (async () => {
      try {
        const [b, l] = await Promise.all([fetch("/api/books"), fetch("/api/loans")]);
        if (b.status === 401 || l.status === 401) { setState("login"); return; }
        if (!b.ok || !l.ok) { setState("error"); return; }
        setBooks((await b.json()).books ?? []);
        setLoans((await l.json()).loans ?? []);
        setState("ready");
      } catch { setState("error"); }
    })();
  }, []);
  const total = books?.length ?? 0;
  const tersedia = books?.filter((b) => b.available > 0).length ?? 0;
  const dipinjam = loans?.filter((l) => l.status === "dipinjam").length ?? 0;
  const terlambat = loans?.filter((l) => l.status === "terlambat").length ?? 0;
  const show = (n: number) => (state === "ready" ? String(n) : "—");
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
      <div className="card"><div className="stat">{show(total)}</div><div>Judul di katalog</div></div>
      <div className="card"><div className="stat">{show(tersedia)}</div><div>Judul tersedia</div></div>
      <div className="card"><div className="stat">{show(dipinjam)}</div><div>Sedang dipinjam</div></div>
      <div className="card"><div className="stat">{show(terlambat)}</div><div>Terlambat dikembalikan</div></div>
    </div>
    {state === "login" && <div className="card"><p>Silakan <Link href="/login">masuk</Link> untuk melihat ringkasan koleksi sekolah Anda.</p></div>}
    {state === "error" && <div className="card"><p>Gagal memuat ringkasan koleksi. Coba muat ulang halaman.</p></div>}
    {state === "ready" && total === 0 && <div className="card"><h2>Katalog masih kosong</h2><p className="muted">Belum ada buku yang terdata di sekolah ini. Admin dapat mengimpor buku lewat menu <Link href="/impor">Impor</Link> atau menambahkannya satu per satu dari Katalog.</p></div>}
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
      <p className="muted">Cari judul, penulis, kode BK-xxxx, atau ISBN di Katalog.</p>
    </div>
  </>);
}
