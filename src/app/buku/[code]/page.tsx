import { notFound } from "next/navigation";
import Link from "next/link";
import QRCode from "@/components/QRCode";
import ConfigBanner from "@/components/ConfigBanner";
import { DEMO_BOOKS, bookStatus } from "@/lib/data";
export default function DetailBuku({ params }: { params: { code: string } }) {
  const book = DEMO_BOOKS.find((b) => b.code.toLowerCase() === params.code.toLowerCase());
  if (!book) return notFound();
  return (<>
    <p><Link href="/katalog">← Kembali ke Katalog</Link></p>
    <h1>{book.title}</h1><ConfigBanner />
    <div className="card">
      <p><strong>Kode:</strong> {book.code} · <strong>Penulis:</strong> {book.author} · <strong>Penerbit:</strong> {book.publisher}</p>
      <p><strong>ISBN:</strong> {book.isbn} · <strong>Seri:</strong> {book.series ?? "—"} · <strong>Kategori:</strong> {book.category} · <strong>Rak:</strong> {book.shelf}</p>
      <p><strong>Status:</strong> {bookStatus(book) === "tersedia" ? `Tersedia (${book.available}/${book.copies} eksemplar)` : "Semua eksemplar sedang dipinjam"}</p>
      <p><Link className="btn" href="/sirkulasi">Pinjam buku ini</Link></p>
    </div>
    <div className="card"><h2>Kode QR buku</h2><p className="muted">Tempel di sampul / rak. Memindai QR membuka halaman detail ini.</p><QRCode text={book.code} label={book.code} /></div>
  </>);
}
