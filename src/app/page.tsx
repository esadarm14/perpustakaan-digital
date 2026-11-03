"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import SafeImage from "@/components/SafeImage";
import type { Book, Loan } from "@/lib/types";

export default function Home() {
  const [books, setBooks] = useState<Book[] | null>(null);
  const [loans, setLoans] = useState<Loan[] | null>(null);
  const [state, setState] = useState<"loading" | "login" | "ready" | "error">("loading");

  useEffect(() => {
    (async () => {
      try {
        const [booksResponse, loansResponse] = await Promise.all([fetch("/api/books"), fetch("/api/loans")]);
        if (booksResponse.status === 401 || loansResponse.status === 401) { setState("login"); return; }
        if (!booksResponse.ok || !loansResponse.ok) { setState("error"); return; }
        setBooks((await booksResponse.json()).books ?? []);
        setLoans((await loansResponse.json()).loans ?? []);
        setState("ready");
      } catch { setState("error"); }
    })();
  }, []);

  const total = books?.length ?? 0;
  const tersedia = books?.filter((book) => book.available > 0).length ?? 0;
  const dipinjam = loans?.filter((loan) => loan.status === "dipinjam").length ?? 0;
  const terlambat = loans?.filter((loan) => loan.status === "terlambat").length ?? 0;

  return (<>
    <section className="card hero home-hero">
      <div className="hero-body home-hero-copy">
        <p className="home-eyebrow">UPT SD Negeri Gunung Gede 03</p>
        <h1>Temukan cerita berikutnya.</h1>
        <p className="muted">Katalog digital khusus warga sekolah—telusuri koleksi, cek ketersediaan buku, dan temukan bacaan yang cocok untukmu.</p>
        <div className="home-hero-actions">
          <Link className="btn" href="/katalog">Jelajahi Katalog <span aria-hidden="true">→</span></Link>
          <Link className="btn secondary" href="/login">Masuk</Link>
        </div>
        <p className="home-activation-note">Siswa baru? <Link href="/aktivasi">Aktivasi dengan token undangan</Link>.</p>
      </div>
      <div className="scene-3d home-hero-art">
        <SafeImage src="/images/hero-perpustakaan.webp" alt="Ruang perpustakaan sekolah yang terang dengan rak-rak buku dan meja baca" width={1200} height={630} priority className="hero-img" />
      </div>
    </section>
    <ConfigBanner />

    {state === "ready" && (
      <section className="home-stats-grid" aria-label="Ringkasan perpustakaan">
        <div className="card"><div className="stat">{total}</div><div>Judul di katalog</div></div>
        <div className="card"><div className="stat">{tersedia}</div><div>Judul tersedia</div></div>
        <div className="card"><div className="stat">{dipinjam}</div><div>Pinjaman aktif</div></div>
        <div className="card"><div className="stat">{terlambat}</div><div>Pinjaman terlambat</div></div>
      </section>
    )}
    {state === "login" && (
      <section className="card home-login-prompt">
        <div><h2>Masuk untuk melihat katalog sekolah</h2><p className="muted">Koleksi dan ketersediaannya hanya dapat dilihat oleh warga sekolah.</p></div>
        <Link className="btn" href="/login">Masuk ke akun sekolah <span aria-hidden="true">→</span></Link>
      </section>
    )}
    {state === "error" && <div className="card" role="status"><p>Ringkasan belum dapat dimuat. Coba muat ulang halaman.</p></div>}
    {state === "ready" && total === 0 && <div className="card"><h2>Katalog masih kosong</h2><p className="muted">Belum ada buku yang terdata. Admin dapat mengimpor buku melalui menu <Link href="/impor">Impor</Link>.</p></div>}

    <section className="home-feature-grid" aria-label="Jelajahi perpustakaan">
      <article className="card img-card">
        <div className="scene-3d"><SafeImage src="/images/sudut-baca.webp" alt="Sudut baca yang nyaman dengan kursi dan lampu baca di dekat rak buku" width={800} height={450} className="img-card-img" /></div>
        <div className="img-card-body">
          <p className="home-eyebrow">MULAI MEMBACA</p>
          <h2>Sudut Baca</h2>
          <p className="muted">Tempat nyaman untuk mulai membaca—pilih buku dan jadwalkan kunjungan ke perpustakaan.</p>
        </div>
      </article>
      <article className="card img-card">
        <div className="scene-3d"><SafeImage src="/images/tumpukan-buku.webp" alt="Tumpukan buku-buku berwarna di atas meja perpustakaan" width={800} height={450} className="img-card-img" /></div>
        <div className="img-card-body">
          <p className="home-eyebrow">REKOMENDASI UNTUKMU</p>
          <h2>Temukan bacaan favorit</h2>
          <p className="muted">Lihat rekomendasi berdasarkan minat dan riwayat peminjamanmu.</p>
          <p><Link className="btn secondary" href="/untukku">Lihat rekomendasi →</Link></p>
        </div>
      </article>
    </section>
  </>);
}
