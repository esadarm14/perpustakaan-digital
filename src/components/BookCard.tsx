import Link from "next/link";
import BookCover from "./BookCover";
import StatusBadge from "./StatusBadge";
import type { Book } from "@/lib/types";

// Kartu buku untuk katalog, rak beranda, dan rekomendasi. Seluruh kartu
// dapat diklik (tautan judul membentang menutupi kartu).
export default function BookCard({ book, reason, compact }: { book: Book; reason?: string; compact?: boolean }) {
  const available = book.available > 0;
  return (
    <article className="card book-card">
      <BookCover title={book.title} author={book.author} category={book.category} pick={book.librarian_pick} coverUrl={book.cover_url} size={compact ? "sm" : undefined} />
      <h3 className="book-card-title"><Link href={`/buku/${book.code}`}>{book.title}</Link></h3>
      <p className="book-card-meta">{book.author}</p>
      {reason && <p className="reason">{reason}</p>}
      <div className="badge-row">
        {available
          ? <StatusBadge status="tersedia">Tersedia {book.available}/{book.copies}</StatusBadge>
          : <StatusBadge status="dipinjam">Sedang dipinjam</StatusBadge>}
        {!compact && book.shelf && <span className="code-tag">{book.shelf}</span>}
      </div>
    </article>
  );
}
