"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import SafeImage from "@/components/SafeImage";
import BookCover from "@/components/BookCover";
import { CATEGORIES, DEMO_BOOKS, bookStatus } from "@/lib/data";

export default function Katalog() {
  const [q, setQ] = useState(""); const [cat, setCat] = useState("Semua"); const [shelf, setShelf] = useState("Semua"); const [status, setStatus] = useState("Semua");
  const shelves = useMemo(() => ["Semua", ...Array.from(new Set(DEMO_BOOKS.map((b) => b.shelf)))], []);
  const list = DEMO_BOOKS.filter((b) => {
    const hay = `${b.title} ${b.author} ${b.code} ${b.isbn ?? ""}`.toLowerCase();
    return (!q || hay.includes(q.toLowerCase())) && (cat === "Semua" || b.category === cat) && (shelf === "Semua" || b.shelf === shelf) && (status === "Semua" || bookStatus(b) === status);
  });
  return (<>
    <h1>Katalog Buku</h1><ConfigBanner />
    <input className="search" placeholder="🔍 Cari judul, penulis, kode BK-xxxx, atau ISBN…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Pencarian katalog" />
    <div style={{ display: "flex", gap: 12, marginTop: 12, flexWrap: "wrap" }}>
      <label>Kategori <select value={cat} onChange={(e) => setCat(e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
      <label>Rak <select value={shelf} onChange={(e) => setShelf(e.target.value)}>{shelves.map((s) => <option key={s}>{s}</option>)}</select></label>
      <label>Status <select value={status} onChange={(e) => setStatus(e.target.value)}><option>Semua</option><option value="tersedia">Tersedia</option><option value="dipinjam">Dipinjam</option></select></label>
    </div>
    <p className="muted">{list.length} hasil</p>
    <div className="grid">{list.map((b) => (
      <article className="card" key={b.id}>
        <BookCover title={b.title} />
        <h3><Link href={`/buku/${b.code}`}>{b.title}</Link></h3>
        <p className="muted">{b.author} · {b.category} · {b.shelf}</p>
        <p><span className="badge">{b.code}</span>{bookStatus(b) === "tersedia" ? <span className="badge">Tersedia ({b.available}/{b.copies})</span> : <span className="badge warn">Dipinjam</span>}{b.librarian_pick && <span className="badge">⭐ Pilihan pustakawan</span>}</p>
      </article>))}
    </div>
    {list.length === 0 && <div className="card" style={{ textAlign: "center" }}>
      <div className="scene-3d"><SafeImage src="/images/tumpukan-buku.webp" alt="Tumpukan buku-buku berwarna di atas meja perpustakaan" width={800} height={450} className="empty-img" /></div>
      <h2>Belum ada buku yang cocok</h2>
      <p className="muted">Coba kata kunci lain, atau ubah kategori, rak, dan status di atas. Rak perpustakaan masih menunggu buku berikutnya untukmu.</p>
    </div>}
  </>);
}
