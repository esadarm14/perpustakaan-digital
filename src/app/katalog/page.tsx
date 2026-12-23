"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import Illustration from "@/components/Illustration";
import BookCard from "@/components/BookCard";
import Icon from "@/components/Icon";
import PageHeader from "@/components/PageHeader";
import { SkeletonCards } from "@/components/Skeleton";
import { useMe } from "@/components/useMe";
import { bookStatus } from "@/lib/data";
import type { Book } from "@/lib/types";

type Sort = "judul" | "tersedia" | "penulis";

export default function Katalog() {
  const { isStaff } = useMe();
  const [books, setBooks] = useState<Book[]>([]);
  const [state, setState] = useState<"loading" | "login" | "ready" | "error">("loading");
  const [q, setQ] = useState(""); const [cat, setCat] = useState("Semua"); const [shelf, setShelf] = useState("Semua");
  const [status, setStatus] = useState("Semua"); const [sort, setSort] = useState<Sort>("judul");

  useEffect(() => {
    // Filter awal dari tautan (mis. /katalog?kategori=Fiksi dari beranda).
    const p = new URLSearchParams(window.location.search);
    if (p.get("q")) setQ(p.get("q")!);
    if (p.get("kategori")) setCat(p.get("kategori")!);
    if (p.get("status") === "tersedia" || p.get("status") === "dipinjam") setStatus(p.get("status")!);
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

  const categories = useMemo(() => {
    const map = new Map<string, number>();
    books.forEach((b) => b.category && map.set(b.category, (map.get(b.category) ?? 0) + 1));
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], "id"));
  }, [books]);
  const shelves = useMemo(() => ["Semua", ...Array.from(new Set(books.map((b) => b.shelf).filter(Boolean))).sort()], [books]);
  const list = books.filter((b) => {
    const hay = `${b.title} ${b.author} ${b.code} ${b.isbn ?? ""} ${b.series ?? ""}`.toLowerCase();
    return (!q || hay.includes(q.toLowerCase().trim())) && (cat === "Semua" || b.category === cat) && (shelf === "Semua" || b.shelf === shelf) && (status === "Semua" || bookStatus(b) === status);
  }).sort((a, b) => sort === "tersedia" ? b.available - a.available || a.title.localeCompare(b.title, "id")
    : sort === "penulis" ? a.author.localeCompare(b.author, "id") : a.title.localeCompare(b.title, "id"));
  const filtered = q || cat !== "Semua" || shelf !== "Semua" || status !== "Semua";
  const reset = () => { setQ(""); setCat("Semua"); setShelf("Semua"); setStatus("Semua"); };

  return (<>
    <PageHeader icon="katalog" eyebrow="Koleksi sekolah" title="Katalog buku"
      description="Cari buku berdasarkan judul, penulis, kode, atau ISBN, lalu cek ketersediaannya di rak."
      actions={isStaff ? (<>
        <Link href="/pindai" className="btn secondary"><Icon name="plus" size={18} /> Tambah 1 buku</Link>
        <Link href="/impor" className="btn secondary"><Icon name="impor" size={18} /> Impor banyak buku</Link>
      </>) : undefined} />
    <ConfigBanner />
    {state === "loading" && <SkeletonCards count={8} />}
    {state === "login" && (
      <div className="card empty-state">
        <Illustration name="masuk" className="empty-img" />
        <h2>Masuk untuk melihat koleksi</h2>
        <p className="muted">Katalog ini khusus warga UPT SD Negeri Gunung Gede 03.</p>
        <Link className="btn" href="/login">Masuk dengan akun sekolah</Link>
      </div>
    )}
    {state === "error" && <div className="callout danger" role="alert"><Icon name="peringatan" size={20} /><p>Katalog belum dapat dimuat. Periksa koneksi internet lalu muat ulang halaman.</p></div>}
    {state === "ready" && (<>
      <div className="toolbar">
        <div className="search-wrap">
          <Icon name="cari" size={20} />
          <input className="search" type="search" placeholder="Cari judul, penulis, kode BK-xxxx, atau ISBN…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari di katalog" />
        </div>
        <label>Rak<select value={shelf} onChange={(e) => setShelf(e.target.value)}>{shelves.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Urutkan<select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          <option value="judul">Judul (A–Z)</option><option value="penulis">Penulis (A–Z)</option><option value="tersedia">Paling tersedia</option>
        </select></label>
      </div>
      <div className="chip-row" role="group" aria-label="Filter kategori">
        <button type="button" className="chip" aria-pressed={cat === "Semua"} onClick={() => setCat("Semua")}>Semua <span className="chip-count">{books.length}</span></button>
        {categories.map(([c, n]) => <button type="button" key={c} className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>{c} <span className="chip-count">{n}</span></button>)}
        <span style={{ width: 1, background: "var(--outline-variant)", margin: "6px 4px", flex: "none" }} aria-hidden="true" />
        <button type="button" className="chip" aria-pressed={status === "tersedia"} onClick={() => setStatus(status === "tersedia" ? "Semua" : "tersedia")}>Hanya yang tersedia</button>
      </div>
      <p className="result-count" aria-live="polite">
        {list.length} buku{filtered && <> · <button type="button" className="text" style={{ minHeight: 0, padding: "2px 6px", display: "inline" }} onClick={reset}>Hapus filter</button></>}
      </p>
      {list.length > 0 && <div className="book-grid">{list.map((b) => <BookCard key={b.id} book={b} />)}</div>}
      {list.length === 0 && (
        <div className="card empty-state">
          <Illustration name={books.length === 0 ? "kosong" : "cari"} className="empty-img" />
          {books.length === 0
            ? (<><h2>Belum ada buku di katalog</h2><p className="muted">Katalog sekolah ini masih kosong.{isStaff && <> Tambahkan koleksi lewat tombol <Link href="/pindai">Tambah 1 buku</Link> atau <Link href="/impor">Impor banyak buku</Link>.</>}</p></>)
            : (<><h2>Tidak ada buku yang cocok</h2><p className="muted">Coba kata kunci lain atau hapus filter yang sedang aktif.</p><button type="button" className="secondary" onClick={reset}>Hapus semua filter</button></>)}
        </div>
      )}
    </>)}
  </>);
}
