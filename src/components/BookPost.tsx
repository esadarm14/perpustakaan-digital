"use client";
import { useState } from "react";
import Link from "next/link";
import BookCover, { coverColor } from "./BookCover";
import Icon from "./Icon";
import type { Book } from "@/lib/types";

// Satu "kiriman" buku di beranda: kategori dan rak di atas, sampul besar,
// tombol, lalu judul dan ketersediaan.
export default function BookPost({ book, isStaff }: { book: Book; isStaff: boolean }) {
  const [shared, setShared] = useState("");
  const href = `/buku/${book.code}`;
  const color = { ["--cover" as string]: coverColor(book.category || book.title) };

  const share = async () => {
    const url = `${window.location.origin}${href}`;
    try {
      if (navigator.share) { await navigator.share({ title: book.title, url }); return; }
      await navigator.clipboard.writeText(url);
      setShared("Tautan disalin");
    } catch (e) {
      if ((e as Error).name !== "AbortError") setShared("Tautan belum bisa dibagikan");
    }
  };

  return (
    <article className="post">
      <header className="post-head">
        <span className="story-face" style={color} aria-hidden="true">{(book.category || book.title)[0]}</span>
        <p className="grow"><strong>{book.category || "Tanpa kategori"}</strong><br /><span>{book.shelf}</span></p>
        {book.librarian_pick && <span className="badge pick">Pilihan pustakawan</span>}
      </header>
      <Link href={href} className="post-stage" style={color} tabIndex={-1} aria-hidden="true">
        <BookCover title={book.title} author={book.author} category={book.category} pick={book.librarian_pick} coverUrl={book.cover_url} />
      </Link>
      <div className="post-actions">
        <Link href={href} className="icon-link" aria-label={`Lihat detail ${book.title}`} title="Lihat detail"><Icon name="buku" size={24} /></Link>
        <button type="button" className="icon-link" onClick={share} aria-label={`Bagikan ${book.title}`} title="Bagikan"><Icon name="bagikan" size={24} /></button>
        <span className="muted" role="status">{shared}</span>
        {isStaff && book.available > 0 && (
          <Link href={`/sirkulasi?buku=${book.code}`} className="btn text end">Catat peminjaman</Link>
        )}
      </div>
      <h2 className="post-title"><Link href={href}>{book.title}</Link></h2>
      <p className="post-by">{book.author}</p>
      <p className="post-stock">
        {book.available > 0
          ? <><span className="stock-ok">{book.available} dari {book.copies} tersedia</span>{book.shelf && ` di ${book.shelf}`}</>
          : <span className="stock-out">Semua eksemplar sedang dipinjam</span>}
      </p>
    </article>
  );
}
