"use client";

import { useState } from "react";

// Sampul generik untuk buku tanpa gambar sampul: warna gradasi dipilih dari
// kategori (buku sekategori berwarna senada) lalu digeser sedikit oleh judul
// agar tiap sampul tetap berbeda. Judul ditulis di sampul seperti buku asli.
// Bila buku punya foto sampul (coverUrl), foto itu yang tampil; bila foto
// gagal dimuat, kembali ke sampul generik.
const PALETTES: [string, string][] = [
  ["#1868dd", "#0b3a75"], // biru BBGTK
  ["#ff8f1e", "#c2410c"], // oranye
  ["#0ea5a4", "#0f5e6e"], // teal
  ["#7c3aed", "#3b1d8f"], // ungu
  ["#16a34a", "#14532d"], // hijau
  ["#e11d74", "#7a1043"], // merah muda
  ["#0369d1", "#1e1b6b"], // indigo
  ["#d97706", "#7c2d12"], // amber
];

function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) % 104729;
  return Math.abs(h);
}

export default function BookCover({ title, author, category, size, pick, coverUrl }: {
  title: string; author?: string; category?: string; size?: "sm" | "lg"; pick?: boolean; coverUrl?: string | null;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const base = category ? hash(category.toLowerCase()) : hash(title);
  const [c1, c2] = PALETTES[(base + (category ? hash(title) % 2 : 0)) % PALETTES.length];
  const photo = coverUrl && failed !== coverUrl ? coverUrl : null;
  return (
    <div className={`book-cover${size ? ` ${size}` : ""}${photo ? " has-photo" : ""}`} style={{ ["--c1" as string]: c1, ["--c2" as string]: c2 }} aria-hidden="true">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="book-cover-img" src={photo} alt="" loading="lazy" decoding="async" onError={() => setFailed(photo)} />
      ) : (<>
        {category && <span className="book-cover-category">{category}</span>}
        <span className="book-cover-title">{title}</span>
        {author && <span className="book-cover-author">{author}</span>}
      </>)}
      {pick && <span className="book-cover-ribbon" />}
    </div>
  );
}
