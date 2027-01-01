"use client";

import { useState } from "react";

// Buku tanpa foto tampil sebagai buku berjilid kain dengan label kertas.
// Warna kain dipilih dari kategori, sehingga buku sekategori senada di
// katalog, di lingkaran kategori, dan di feed.
// Bila buku punya foto sampul (coverUrl), foto itu yang tampil; bila foto
// gagal dimuat, kembali ke jilid kain.
const KAIN = [
  "#17468f", // biru tua
  "#7a2e3a", // merah marun
  "#1f6154", // hijau botol
  "#8a5a14", // cokelat madu
  "#46397f", // ungu terung
  "#2d5f7c", // biru laut
  "#5b4636", // cokelat tanah
  "#8c3f1f", // bata
  "#3d5a24", // hijau zaitun
  "#6b2a5b", // anggur
];

/** Warna jilid untuk kategori (atau judul bila tanpa kategori). */
export function coverColor(text: string): string {
  // Pengali dipilih agar kategori yang umum di sekolah mendapat warna berbeda.
  let h = 7;
  for (const ch of text.toLowerCase()) h = (h * 499 + ch.charCodeAt(0)) % 104729;
  return KAIN[h % KAIN.length];
}

export default function BookCover({ title, author, category, pick, coverUrl }: {
  title: string; author?: string; category?: string; pick?: boolean; coverUrl?: string | null;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const photo = coverUrl && failed !== coverUrl ? coverUrl : null;
  return (
    <div className="book-cover" style={{ ["--cover" as string]: coverColor(category || title) }} aria-hidden="true">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="book-cover-img" src={photo} alt="" loading="lazy" decoding="async" onError={() => setFailed(photo)} />
      ) : (<>
        <span className="book-cover-label">
          <span className="book-cover-title">{title}</span>
          {author && <span className="book-cover-author">{author}</span>}
        </span>
        {category && <span className="book-cover-category">{category}</span>}
      </>)}
      {pick && <span className="book-cover-ribbon" />}
    </div>
  );
}
