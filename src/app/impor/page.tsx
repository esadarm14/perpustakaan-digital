"use client";
import { useEffect, useState } from "react";
import ConfigBanner from "@/components/ConfigBanner";
import { parseDelimited, previewImport, type PreviewRow } from "@/lib/import-utils";
import type { Book } from "@/lib/types";

// Pratinjau duplikat memakai katalog nyata dari /api/books, bukan daftar
// contoh. Server tetap memeriksa ulang duplikat terhadap katalog nyata
// saat menyimpan, jadi pratinjau ini tidak pernah menjadi satu-satunya
// penentu duplikat.
export default function Impor() {
  const [rows, setRows] = useState<PreviewRow[]>([]); const [paste, setPaste] = useState(""); const [msg, setMsg] = useState("");
  const [existing, setExisting] = useState<Book[]>([]); const [catalogLoaded, setCatalogLoaded] = useState(false);
  useEffect(() => {
    (async () => {
      try { const res = await fetch("/api/books"); if (res.ok) setExisting((await res.json()).books ?? []); } catch { /* pratinjau tetap jalan; server memeriksa ulang */ }
      setCatalogLoaded(true);
    })();
  }, []);
  const runPreview = (text: string) => setRows(previewImport(parseDelimited(text), existing));
  // Unduh CSV contoh/template langsung dari browser (Blob, tanpa server).
  // Contoh memakai satu ISBN asli yang terverifikasi (Hujan — Tere Liye);
  // baris lain sengaja dikosongkan ISBN-nya — JANGAN dikarang.
  const downloadCsv = (filename: string, content: string) => {
    const blob = new Blob(["\uFEFF" + content], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = filename; a.click();
    URL.revokeObjectURL(a.href);
  };
  const CSV_HEADER = "judul,penulis,isbn,kategori,rak,eksemplar,penerbit,seri";
  const downloadContoh = () => downloadCsv("contoh-impor-buku.csv", [
    CSV_HEADER,
    "Hujan,Tere Liye,9786020324784,Fiksi,Rak A1,5,Gramedia Pustaka Utama,",
    "\"Kamus Bergambar, Edisi Lengkap\",Tim Penyusun,,Referensi,Rak B2,2,,",
    "Laskar Pelangi,Andrea Hirata,,Fiksi,Rak A1,3,Bentang Pustaka,",
  ].join("\n") + "\n");
  const downloadTemplate = () => downloadCsv("template-impor-buku.csv", CSV_HEADER + "\n");
  const save = async () => {
    const baru = rows.filter((r) => r.status === "Baru");
    const res = await fetch("/api/import/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rows: baru }) });
    const j = await res.json(); setMsg(res.ok ? `Pratinjau server: ${j.summary?.baru ?? baru.length} baru, ${j.summary?.duplikat ?? 0} duplikat (tidak disimpan).` : `Gagal: ${j.error ?? res.status}`);
  };
  return (<><h1>Impor Buku Massal</h1><ConfigBanner />
    <div className="card"><h2 style={{ marginTop: 0 }}>Unduh contoh CSV</h2>
      <p className="muted">Belum punya file? Unduh dulu contohnya, isi dengan data buku asli, lalu unggah kembali di bawah.</p>
      <p style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" onClick={downloadContoh}>Unduh contoh CSV (terisi)</button>
        <button type="button" className="secondary" onClick={downloadTemplate}>Unduh template kosong</button>
      </p>
      <ul className="muted" style={{ marginBottom: 8 }}>
        <li>Urutan kolom: <code>judul, penulis, isbn, kategori, rak, eksemplar, penerbit, seri</code> — baris header <strong>tidak boleh diubah</strong>.</li>
        <li>ISBN <strong>salin persis dari sampul buku</strong> atau kosongkan saja — jangan dikarang, karena ISBN karangan tidak akan ditemukan saat dipindai.</li>
        <li>Judul yang mengandung koma wajib diapit tanda kutip, contoh: <code>"Kamus Bergambar, Edisi Lengkap"</code>.</li>
        <li>Kolom eksemplar diisi angka saja (jumlah salinan buku).</li>
      </ul>
      <p style={{ color: "#b3261e" }}><strong>Perhatian:</strong> contoh di file ini hanya ilustrasi — <strong>ganti dengan data buku asli</strong> sebelum menekan tombol Simpan, atau buku contoh akan ikut masuk ke katalog.</p>
    </div>
    <div className="card"><h2 style={{ marginTop: 0 }}>Unggah / tempel data</h2>
      <p>Unggah CSV/TSV atau tempel dari Google Sheets (kolom: judul, penulis, isbn, kategori, rak, eksemplar, penerbit, seri). Baris pertama adalah header.</p>
      <input type="file" accept=".csv,.tsv,.txt" onChange={async (e) => { const f = e.target.files?.[0]; if (f) runPreview(await f.text()); }} />
      <textarea rows={6} style={{ marginTop: 12 }} placeholder={"judul\tpenulis\tisbn\nContoh Buku\tContoh Penulis\t9780000000099"} value={paste} onChange={(e) => setPaste(e.target.value)} />
      <p><button type="button" onClick={() => runPreview(paste)}>Pratinjau</button></p>
      <p className="muted">Contoh tempel dari Sheets: salin sel di Sheets lalu tempel di sini (tab sebagai pemisah). Duplikat dikenali dari ISBN, atau judul+penulis bila ISBN kosong.</p>
    </div>
    {rows.length > 0 && <div className="card"><h2>Pratinjau ({rows.length} baris)</h2>
      {!catalogLoaded && <p className="muted">Katalog nyata masih dimuat; duplikat akan diperiksa ulang oleh server saat menyimpan.</p>}
      <p>Baru: {rows.filter((r) => r.status === "Baru").length} · Duplikat: {rows.filter((r) => r.status === "Duplikat").length} · Tidak valid: {rows.filter((r) => r.status === "Tidak valid").length} — duplikat &amp; tidak valid tidak disimpan.</p>
      <table><thead><tr><th>Judul</th><th>Penulis</th><th>ISBN</th><th>Status</th><th>Keterangan</th></tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}><td>{r.title}</td><td>{r.author}</td><td>{r.isbn}</td><td>{r.status}</td><td>{r.reason}</td></tr>)}</tbody></table>
      <p><button type="button" onClick={save}>Simpan hanya yang Baru</button> {msg && <span>{msg}</span>}</p>
    </div>}
  </>);
}
