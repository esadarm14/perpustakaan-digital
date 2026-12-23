"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ConfigBanner from "@/components/ConfigBanner";
import SafeImage from "@/components/SafeImage";
import BookCard from "@/components/BookCard";
import Icon from "@/components/Icon";
import { SkeletonCards } from "@/components/Skeleton";
import { useMe } from "@/components/useMe";
import { statusEfektif } from "@/lib/format";
import type { Book, Loan } from "@/lib/types";

export default function Home() {
  const router = useRouter();
  const { me, isStaff } = useMe();
  const [books, setBooks] = useState<Book[] | null>(null);
  const [loans, setLoans] = useState<Loan[] | null>(null);
  const [state, setState] = useState<"loading" | "login" | "ready" | "error">("loading");
  const [q, setQ] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const [booksResponse, loansResponse] = await Promise.all([fetch("/api/books"), fetch("/api/loans")]);
        if (booksResponse.status === 401) { setState("login"); return; }
        if (!booksResponse.ok) { setState("error"); return; }
        setBooks((await booksResponse.json()).books ?? []);
        setLoans(loansResponse.ok ? (await loansResponse.json()).loans ?? [] : []);
        setState("ready");
      } catch { setState("error"); }
    })();
  }, []);

  const total = books?.length ?? 0;
  const tersedia = books?.filter((book) => book.available > 0).length ?? 0;
  const aktif = (loans ?? []).filter((loan) => loan.status !== "dikembalikan").map(statusEfektif);
  const dipinjam = aktif.length;
  const terlambat = aktif.filter((s) => s === "terlambat").length;
  const categories = useMemo(() => {
    const map = new Map<string, number>();
    (books ?? []).forEach((b) => b.category && map.set(b.category, (map.get(b.category) ?? 0) + 1));
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [books]);
  const picks = (books ?? []).filter((b) => b.librarian_pick);
  const shelfBooks = picks.length > 0 ? picks : (books ?? []).filter((b) => b.available > 0).slice(0, 8);
  const greeting = me?.full_name && !me.demo ? `Halo, ${me.full_name.split(" ")[0]}!` : "Selamat datang!";

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(q.trim() ? `/katalog?q=${encodeURIComponent(q.trim())}` : "/katalog");
  };

  return (<>
    <section className="card hero home-hero" aria-labelledby="hero-title">
      <div className="hero-body home-hero-copy">
        <p className="home-eyebrow">UPT SD Negeri Gunung Gede 03</p>
        <h1 id="hero-title">Temukan cerita berikutnya.</h1>
        <p className="muted">{greeting} Cari buku, cek ketersediaannya, dan temukan bacaan yang cocok untukmu.</p>
        <form className="hero-search" role="search" onSubmit={search}>
          <Icon name="cari" size={20} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari judul, penulis, atau ISBN…" aria-label="Cari buku" />
          <button type="submit">Cari</button>
        </form>
        {categories.length > 0 && (
          <div className="hero-chips" aria-label="Kategori populer">
            {categories.slice(0, 5).map(([c]) => <Link key={c} href={`/katalog?kategori=${encodeURIComponent(c)}`}>{c}</Link>)}
          </div>
        )}
        <div className="home-hero-actions">
          <Link className="btn hero-primary" href="/katalog">Jelajahi katalog <Icon name="panah-kanan" size={18} /></Link>
          {!me && <Link className="btn hero-ghost" href="/login">Masuk</Link>}
          {me && !isStaff && <Link className="btn hero-ghost" href="/untukku">Rekomendasi untukku</Link>}
          {isStaff && <Link className="btn hero-ghost" href="/sirkulasi">Catat peminjaman</Link>}
        </div>
      </div>
      <div className="scene-3d home-hero-art">
        <SafeImage src="/images/hero-perpustakaan.svg" alt="" width={1200} height={630} priority className="hero-img" />
        {state === "ready" && (
          <div className="hero-float" aria-hidden="true">
            <span className="page-header-icon"><Icon name="buku" size={20} /></span>
            <span><strong>{tersedia} judul</strong>siap dipinjam</span>
          </div>
        )}
      </div>
    </section>
    <ConfigBanner />

    {state === "loading" && <SkeletonCards count={5} />}

    {state === "ready" && isStaff && (
      <section className="stat-tiles" aria-label="Ringkasan perpustakaan">
        <Link href="/katalog" className="stat-tile">
          <span className="page-header-icon tone-primary"><Icon name="buku" /></span>
          <span><span className="stat-tile-value">{total}</span><span className="stat-tile-label">Judul di katalog</span></span>
        </Link>
        <Link href="/katalog?status=tersedia" className="stat-tile">
          <span className="page-header-icon tone-success"><Icon name="cek" /></span>
          <span><span className="stat-tile-value">{tersedia}</span><span className="stat-tile-label">Judul tersedia</span></span>
        </Link>
        <Link href="/sirkulasi" className="stat-tile">
          <span className="page-header-icon tone-tertiary"><Icon name="sirkulasi" /></span>
          <span><span className="stat-tile-value">{dipinjam}</span><span className="stat-tile-label">Sedang dipinjam</span></span>
        </Link>
        <Link href="/sirkulasi?filter=terlambat" className={`stat-tile${terlambat > 0 ? " alert" : ""}`}>
          <span className="page-header-icon tone-danger"><Icon name="peringatan" /></span>
          <span><span className="stat-tile-value">{terlambat}</span><span className="stat-tile-label">Terlambat</span>{terlambat > 0 && <span className="stat-tile-hint">Perlu ditindaklanjuti</span>}</span>
        </Link>
      </section>
    )}

    {state === "login" && (
      <section className="card home-login-prompt">
        <div><h2>Masuk untuk melihat koleksi sekolah</h2><p className="muted">Koleksi dan ketersediaannya hanya dapat dilihat oleh warga sekolah.</p></div>
        <Link className="btn" href="/login">Masuk ke akun sekolah <Icon name="panah-kanan" size={18} /></Link>
      </section>
    )}
    {state === "error" && <div className="callout danger" role="alert"><Icon name="peringatan" size={20} /><p>Data perpustakaan belum dapat dimuat. Periksa koneksi internet lalu muat ulang halaman.</p></div>}
    {state === "ready" && total === 0 && (
      <div className="card empty-state">
        <SafeImage src="/images/tumpukan-buku.svg" alt="" width={800} height={450} className="empty-img" />
        <h2>Katalog masih kosong</h2>
        <p className="muted">Belum ada buku yang terdata.{isStaff && <> Tambahkan koleksi lewat menu <Link href="/impor">Impor</Link>.</>}</p>
      </div>
    )}

    {state === "ready" && shelfBooks.length > 0 && (
      <section className="section" aria-labelledby="rak-pilihan">
        <div className="section-head">
          <div>
            <p className="eyebrow">{picks.length > 0 ? "Pilihan pustakawan" : "Siap dipinjam"}</p>
            <h2 id="rak-pilihan">{picks.length > 0 ? "Bacaan rekomendasi minggu ini" : "Buku yang bisa kamu pinjam sekarang"}</h2>
          </div>
          <Link href="/katalog">Lihat semua <Icon name="panah-kanan" size={16} /></Link>
        </div>
        <div className="shelf">{shelfBooks.map((b) => <BookCard key={b.id} book={b} compact />)}</div>
      </section>
    )}

    {state === "ready" && categories.length > 0 && (
      <section className="section" aria-labelledby="kategori">
        <div className="section-head"><div><p className="eyebrow">Jelajahi</p><h2 id="kategori">Kategori koleksi</h2></div></div>
        <div className="feature-grid">
          {categories.map(([c, n], i) => (
            <Link key={c} href={`/katalog?kategori=${encodeURIComponent(c)}`} className="card feature-card">
              <span className={`page-header-icon ${["tone-primary", "tone-secondary", "tone-tertiary", "tone-success"][i % 4]}`}><Icon name={["buku", "kilau", "rak", "untukku"][i % 4]} /></span>
              <h3>{c}</h3>
              <p>{n} judul</p>
              <span className="go">Lihat buku <Icon name="panah-kanan" size={16} /></span>
            </Link>
          ))}
        </div>
      </section>
    )}

    <section className="section" aria-labelledby="mulai">
      <div className="section-head"><div><p className="eyebrow">Mulai dari sini</p><h2 id="mulai">Yang bisa kamu lakukan</h2></div></div>
      <div className="feature-grid">
        <Link href="/katalog" className="card feature-card">
          <span className="page-header-icon tone-primary"><Icon name="cari" /></span>
          <h3>Cari buku</h3><p>Telusuri koleksi berdasarkan judul, penulis, kategori, atau rak.</p>
          <span className="go">Buka katalog <Icon name="panah-kanan" size={16} /></span>
        </Link>
        <Link href={me ? "/untukku" : "/login"} className="card feature-card">
          <span className="page-header-icon tone-secondary"><Icon name="untukku" /></span>
          <h3>Rekomendasi untukmu</h3><p>Saran bacaan dari riwayat pinjaman dan minatmu.</p>
          <span className="go">{me ? "Lihat rekomendasi" : "Masuk dulu"} <Icon name="panah-kanan" size={16} /></span>
        </Link>
        {!me && (
          <Link href="/aktivasi" className="card feature-card">
            <span className="page-header-icon tone-tertiary"><Icon name="kartu" /></span>
            <h3>Siswa baru?</h3><p>Aktifkan akunmu dengan token undangan dari sekolah.</p>
            <span className="go">Aktivasi akun <Icon name="panah-kanan" size={16} /></span>
          </Link>
        )}
        {isStaff && (
          <Link href="/laporan" className="card feature-card">
            <span className="page-header-icon tone-tertiary"><Icon name="laporan" /></span>
            <h3>Laporan</h3><p>Pantau tren peminjaman, buku terpopuler, dan keterlambatan.</p>
            <span className="go">Buka laporan <Icon name="panah-kanan" size={16} /></span>
          </Link>
        )}
      </div>
    </section>
  </>);
}
