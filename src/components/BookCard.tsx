import Link from "next/link";
import BookCover from "./BookCover";
import type { Book } from "@/lib/types";

// Petak buku untuk katalog, buku serupa, dan rekomendasi. Seluruh petak
// dapat diklik (tautan judul membentang menutupi petak).
export default function BookCard({ book, reason }: { book: Book; reason?: string }) {
  return (
    <article className="book-tile">
      <BookCover title={book.title} author={book.author} category={book.category} pick={book.librarian_pick} coverUrl={book.cover_url} />
      <h3 className="book-tile-title"><Link href={`/buku/${book.code}`}>{book.title}</Link></h3>
      <p className="by">{book.author}</p>
      <p className="stock">
        {book.available > 0
          ? <span className="stock-ok">{book.available} tersedia</span>
          : <span className="stock-out">Sedang dipinjam</span>}
        {book.shelf && <span>{book.shelf}</span>}
      </p>
      {reason && <p>{reason}</p>}
    </article>
  );
}
