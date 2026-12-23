"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import QRCode from "@/components/QRCode";
import ConfigBanner from "@/components/ConfigBanner";
import BookCover from "@/components/BookCover";
import BookCard from "@/components/BookCard";
import CoverUploader from "@/components/CoverUploader";
import Icon from "@/components/Icon";
import Illustration from "@/components/Illustration";
import { SkeletonBlock } from "@/components/Skeleton";
import { useMe } from "@/components/useMe";
import type { Book } from "@/lib/types";

// Detail buku memakai data yang sama dengan Katalog (/api/books).
// Tombol pencatatan pinjaman dan label QR hanya untuk Admin/Pustakawan;
// siswa melihat cara meminjam di perpustakaan.
export default function DetailBuku() {
  const { code } = useParams<{ code: string }>();
  const { isStaff } = useMe();
  const [book, setBook] = useState<Book | null>(null);
  const [related, setRelated] = useState<Book[]>([]);
  const [state, setState] = useState<"loading" | "login" | "ready" | "error" | "notfound">("loading");
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/books");
        if (res.status === 401) { setState("login"); return; }
        if (!res.ok) { setState("error"); return; }
        const all: Book[] = (await res.json()).books ?? [];
        const found = all.find((b) => b.code.toLowerCase() === code.toLowerCase());
        if (!found) { setState("notfound"); return; }
        setBook(found);
        setRelated(all.filter((b) => b.id !== found.id && ((found.series && b.series === found.series) || b.category === found.category || b.author === found.author)).slice(0, 4));
        setState("ready");
      } catch { setState("error"); }
    })();
  }, [code]);

  return (<>
    <Link href="/katalog" className="back-link"><Icon name="panah-kiri" size={18} /> Kembali ke katalog</Link>
    <ConfigBanner />
    {state === "loading" && <SkeletonBlock lines={4} />}
    {state === "login" && <div className="card empty-state"><h2>Masuk untuk melihat detail buku</h2><Link className="btn" href="/login">Masuk</Link></div>}
    {state === "error" && <div className="callout danger" role="alert"><Icon name="peringatan" size={20} /><p>Detail buku belum dapat dimuat. Muat ulang halaman untuk mencoba lagi.</p></div>}
    {state === "notfound" && <div className="card empty-state"><Illustration name="cari" className="empty-img" /><h1>Buku tidak ditemukan</h1><p className="muted">Tidak ada buku dengan kode {code} di katalog sekolah ini.</p><Link className="btn" href="/katalog">Buka katalog</Link></div>}
    {state === "ready" && book && (<>
      <section className="card detail-layout">
        <BookCover title={book.title} author={book.author} category={book.category} size="lg" pick={book.librarian_pick} coverUrl={book.cover_url} />
        <div>
          <div className="badge-row" style={{ margin: "0 0 10px" }}>
            <span className="code-tag">{book.code}</span>
            {book.librarian_pick && <span className="badge pick">★ Pilihan pustakawan</span>}
          </div>
          <h1>{book.title}</h1>
          <p className="detail-author">oleh <strong>{book.author}</strong></p>

          <div className={`availability ${book.available > 0 ? "ok" : "out"}`} role="status">
            <span className="availability-meter" aria-hidden="true">
              {Array.from({ length: Math.min(book.copies, 8) }).map((_, i) => <span key={i} className={i < book.available ? "on" : ""} />)}
            </span>
            <span>
              <strong>{book.available > 0 ? `${book.available} dari ${book.copies} eksemplar tersedia` : "Semua eksemplar sedang dipinjam"}</strong>
              {book.available > 0 ? `Ambil di ${book.shelf}.` : "Coba lagi beberapa hari lagi, atau tanyakan ke pustakawan."}
            </span>
          </div>

          <div className="action-row">
            {isStaff
              ? (book.available > 0
                ? <Link className="btn" href={`/sirkulasi?buku=${book.code}`}><Icon name="sirkulasi" size={18} /> Catat peminjaman</Link>
                : <Link className="btn secondary" href={`/sirkulasi?buku=${book.code}&aksi=return`}><Icon name="kembali" size={18} /> Catat pengembalian</Link>)
              : <p className="muted" style={{ margin: 0 }}>Untuk meminjam, bawa buku dari {book.shelf} ke meja pustakawan bersama kartu anggotamu.</p>}
          </div>

          <dl className="meta-grid">
            <div><dt>Kategori</dt><dd>{book.category || "—"}</dd></div>
            <div><dt>Rak</dt><dd>{book.shelf || "—"}</dd></div>
            <div><dt>Penerbit</dt><dd>{book.publisher || "—"}</dd></div>
            <div><dt>Seri</dt><dd>{book.series || "—"}</dd></div>
            <div><dt>ISBN</dt><dd>{book.isbn || "—"}</dd></div>
            <div><dt>Eksemplar</dt><dd>{book.copies}</dd></div>
          </dl>
        </div>
      </section>

      {isStaff && (
        <details className="panel">
          <summary>
            <span className="page-header-icon tone-primary"><Icon name="kamera" size={20} /></span>
            <span className="grow">Foto sampul<span className="sub">{book.cover_url ? "Ganti atau hapus foto sampul buku ini." : "Tambahkan foto sampul asli agar buku mudah dikenali."}</span></span>
          </summary>
          <div className="panel-body">
            <CoverUploader bookId={book.id} hasCover={Boolean(book.cover_url)}
              suggestedUrl={!book.cover_url && book.isbn ? `https://covers.openlibrary.org/b/isbn/${book.isbn}-L.jpg?default=false` : null}
              suggestedSource="Open Library"
              onChange={(url) => setBook((b) => (b ? { ...b, cover_url: url } : b))} />
          </div>
        </details>
      )}

      {isStaff && (
        <details className="panel">
          <summary>
            <span className="page-header-icon tone-tertiary"><Icon name="qr" size={20} /></span>
            <span className="grow">Label QR buku<span className="sub">Tempel di sampul atau rak; memindainya membuka halaman ini.</span></span>
          </summary>
          <div className="panel-body"><QRCode text={book.code} label={book.code} /></div>
        </details>
      )}

      {related.length > 0 && (
        <section className="section" aria-labelledby="terkait">
          <div className="section-head"><div><p className="eyebrow">Mungkin kamu suka</p><h2 id="terkait">Buku serupa</h2></div></div>
          <div className="book-grid">{related.map((b) => <BookCard key={b.id} book={b} compact />)}</div>
        </section>
      )}
    </>)}
  </>);
}
