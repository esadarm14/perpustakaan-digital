"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import QRCode from "@/components/QRCode";
import ConfigBanner from "@/components/ConfigBanner";
import { bookStatus } from "@/lib/data";
import type { Book } from "@/lib/types";

// Detail buku memakai data nyata dari /api/books (buku yang sama dengan
// yang tampil di Katalog), bukan daftar contoh. Bila belum login atau
// buku tidak ditemukan, tampilkan pesan yang jelas.
export default function DetailBuku() {
  const { code } = useParams<{ code: string }>();
  const [book, setBook] = useState<Book | null>(null);
  const [state, setState] = useState<"loading" | "login" | "ready" | "error" | "notfound">("loading");
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/books");
        if (res.status === 401) { setState("login"); return; }
        if (!res.ok) { setState("error"); return; }
        const found = ((await res.json()).books ?? []).find((b: Book) => b.code.toLowerCase() === code.toLowerCase());
        if (!found) { setState("notfound"); return; }
        setBook(found); setState("ready");
      } catch { setState("error"); }
    })();
  }, [code]);
  return (<>
    <p><Link href="/katalog">← Kembali ke Katalog</Link></p>
    {state === "loading" && <p>Memuat detail buku…</p>}
    {state === "login" && <div className="card"><p>Silakan <Link href="/login">masuk</Link> dulu untuk melihat detail buku.</p></div>}
    {state === "error" && <div className="card"><p>Gagal memuat detail buku. Coba muat ulang halaman.</p></div>}
    {state === "notfound" && <div className="card"><h1>Buku tidak ditemukan</h1><p className="muted">Tidak ada buku dengan kode {code} di katalog sekolah ini.</p></div>}
    {state === "ready" && book && (<>
    <h1>{book.title}</h1><ConfigBanner />
    <div className="card">
      <p><strong>Kode:</strong> {book.code} · <strong>Penulis:</strong> {book.author} · <strong>Penerbit:</strong> {book.publisher}</p>
      <p><strong>ISBN:</strong> {book.isbn} · <strong>Seri:</strong> {book.series ?? "—"} · <strong>Kategori:</strong> {book.category} · <strong>Rak:</strong> {book.shelf}</p>
      <p><strong>Status:</strong> {bookStatus(book) === "tersedia" ? `Tersedia (${book.available}/${book.copies} eksemplar)` : "Semua eksemplar sedang dipinjam"}</p>
      <p><Link className="btn" href="/sirkulasi">Pinjam buku ini</Link></p>
    </div>
    <div className="card"><h2>Kode QR buku</h2><p className="muted">Tempel di sampul / rak. Memindai QR membuka halaman detail ini.</p><QRCode text={book.code} label={book.code} /></div>
    </>)}
  </>);
}
