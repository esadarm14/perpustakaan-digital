"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import SafeImage from "@/components/SafeImage";
import BookCover from "@/components/BookCover";
import { bookStatus } from "@/lib/data";
import type { Book } from "@/lib/types";

// Katalog memakai data nyata dari /api/books. Bila API mengembalikan
// 401 (belum login) atau galat lain, tampilkan pesan yang jelas —
// jangan pernah menampilkan daftar buku contoh sebagai gantinya.
export default function Katalog() {
  const [books, setBooks] = useState<Book[]>([]);
  const [state, setState] = useState<"loading" | "login" | "ready" | "error">("loading");
  const [q, setQ] = useState(""); const [cat, setCat] = useState("Semua"); const [shelf, setShelf] = useState("Semua"); const [status, setStatus] = useState("Semua");
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/books");
        if (res.status === 401) { setState("login"); return; }
        if (!res.ok) { setState("error"); return; }
        setBooks((await res.json()).books ?? []);
        setState("ready");
      } catch { setState("error"); }
    })();
  }, []);
  const categories = useMemo(() => ["Semua", ...Array.from(new Set(books.map((b) => b.category).filter(Boolean)))], [books]);
  const shelves = useMemo(() => ["Semua", ...Array.from(new Set(books.map((b) => b.shelf).filter(Boolean)))], [books]);
  const list = books.filter((b) => {
    const hay = `${b.title} ${b.author} ${b.code} ${b.isbn ?? ""}`.toLowerCase();
    return (!q || hay.includes(q.toLowerCase())) && (cat === "Semua" || b.category === cat) && (shelf === "Semua" || b.shelf === shelf) && (status === "Semua" || bookStatus(b) === status);
  });
  return (<>
    <h1>Katalog Buku</h1>
    <p className="muted">Katalog dan status ketersediaan buku ini khusus warga UPT SD Negeri Gunung Gede 03; masuk dengan akun sekolah untuk melihat koleksi.</p>
    <ConfigBanner />
    {state === "loading" && <div className="card"><p>Memuat katalog…</p></div>}
    {state === "login" && <div className="card"><p>Katalog ini hanya untuk warga sekolah. Silakan <Link href="/login">masuk dengan akun sekolah</Link> untuk melihat koleksi.</p></div>}
    {state === "error" && <div className="card"><p>Gagal memuat katalog. Coba muat ulang halaman atau masuk lagi.</p></div>}
    {state === "ready" && (<>
    <input className="search" placeholder="🔍 Cari judul, penulis, kode BK-xxxx, atau ISBN…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Pencarian katalog" />
    <div style={{ display: "flex", gap: 12, marginTop: 12, flexWrap: "wrap" }}>
      <label>Kategori <select value={cat} onChange={(e) => setCat(e.target.value)}>{categories.map((c) => <option key={c}>{c}</option>)}</select></label>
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
      {books.length === 0
        ? (<><h2>Belum ada buku di katalog</h2><p className="muted">Katalog sekolah ini masih kosong. Admin dapat menambahkan buku lewat menu <Link href="/impor">Impor</Link>.</p></>)
        : (<><h2>Belum ada buku yang cocok</h2><p className="muted">Coba kata kunci lain, atau ubah kategori, rak, dan status di atas. Rak perpustakaan masih menunggu buku berikutnya untukmu.</p></>)}
    </div>}
    </>)}
  </>);
}
