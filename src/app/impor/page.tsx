"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import PageHeader from "@/components/PageHeader";
import Icon from "@/components/Icon";
import { parseDelimited, previewImport, type PreviewRow } from "@/lib/import-utils";
import type { Book } from "@/lib/types";

// Pratinjau duplikat memakai katalog dari /api/books. Server memeriksa ulang
// duplikat saat menyimpan, jadi pratinjau ini bukan satu-satunya penentu.
const STATUS_TONE: Record<string, string> = { "Baru": "success", "Duplikat": "warn", "Tidak valid": "danger" };

export default function Impor() {
  const [rows, setRows] = useState<PreviewRow[]>([]); const [paste, setPaste] = useState("");
  const [msg, setMsg] = useState<{ kind: "success" | "danger"; text: string } | null>(null);
  const [busy, setBusy] = useState(false); const [fileName, setFileName] = useState("");
  const [existing, setExisting] = useState<Book[]>([]);
  useEffect(() => {
    (async () => {
      try { const res = await fetch("/api/books"); if (res.ok) setExisting((await res.json()).books ?? []); } catch { /* server tetap memeriksa ulang */ }
    })();
  }, []);
  const runPreview = (text: string) => { setMsg(null); setRows(previewImport(parseDelimited(text), existing)); };
  // Unduh CSV contoh/template langsung dari browser. Contoh memakai satu ISBN
  // asli yang terverifikasi (Hujan — Tere Liye); baris lain sengaja tanpa
  // ISBN — JANGAN dikarang.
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
  const baru = rows.filter((r) => r.status === "Baru");
  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      const res = await fetch("/api/import/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rows: baru }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { setMsg({ kind: "danger", text: j.error ?? "Impor belum berhasil. Coba lagi." }); return; }
      if (j.demo) { setMsg({ kind: "success", text: `Pemeriksaan selesai: ${j.summary?.baru ?? 0} buku siap ditambahkan. Ini mode demo, jadi belum ada yang disimpan.` }); return; }
      setMsg({ kind: "success", text: `${j.summary?.baru ?? 0} buku ditambahkan ke katalog.${j.summary?.duplikat ? ` ${j.summary.duplikat} duplikat dilewati.` : ""}` });
      setRows([]); setPaste(""); setFileName("");
    } catch { setMsg({ kind: "danger", text: "Tidak dapat terhubung. Periksa koneksi internet lalu coba lagi." }); }
    finally { setBusy(false); }
  };

  return (<>
    <PageHeader icon="impor" eyebrow="Tambah koleksi" title="Impor buku" tone="secondary"
      description="Tambahkan banyak buku sekaligus dari file CSV atau salinan Google Sheets."
      actions={<Link href="/pindai" className="btn secondary"><Icon name="pindai" size={18} /> Satu buku? Pindai ISBN</Link>} />
    <ConfigBanner />
    <div className="steps">
      <section className="card step" aria-labelledby="langkah-1">
        <h2 id="langkah-1">Siapkan file</h2>
        <p className="muted">Unduh template, isi dengan data buku, lalu simpan sebagai CSV.</p>
        <div className="action-row">
          <button type="button" onClick={downloadTemplate}><Icon name="unduh" size={18} /> Template kosong</button>
          <button type="button" className="secondary" onClick={downloadContoh}><Icon name="unduh" size={18} /> Contoh terisi</button>
        </div>
        <details style={{ marginTop: 12 }}>
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>Aturan pengisian</summary>
          <ul className="muted">
            <li>Urutan kolom: <code>judul, penulis, isbn, kategori, rak, eksemplar, penerbit, seri</code>. Jangan ubah baris judul kolom.</li>
            <li>ISBN disalin persis dari sampul, atau dikosongkan. Jangan mengarang ISBN.</li>
            <li>Judul yang mengandung koma diapit tanda kutip, mis. <code>&quot;Kamus Bergambar, Edisi Lengkap&quot;</code>.</li>
            <li>Kolom eksemplar diisi angka (jumlah salinan buku).</li>
          </ul>
        </details>
        <div className="callout warn"><Icon name="peringatan" size={20} /><p>Data di file contoh hanya ilustrasi. Ganti dengan data buku asli sebelum diimpor.</p></div>
      </section>

      <section className="card step" aria-labelledby="langkah-2">
        <h2 id="langkah-2">Unggah atau tempel</h2>
        <label className="file-drop"><Icon name="impor" size={26} /> {fileName || "Pilih file CSV atau TSV"}
          <span className="field-hint">Baris pertama berisi judul kolom</span>
          <input type="file" accept=".csv,.tsv,.txt" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setFileName(f.name); runPreview(await f.text()); } }} /></label>
        <label htmlFor="tempel" style={{ marginTop: 14 }}>Atau tempel dari Google Sheets</label>
        <textarea id="tempel" rows={5} placeholder={"judul\tpenulis\tisbn\nContoh Buku\tContoh Penulis\t"} value={paste} onChange={(e) => setPaste(e.target.value)} />
        <p><button type="button" className="secondary" onClick={() => runPreview(paste)} disabled={!paste.trim()}>Periksa data</button></p>
      </section>

      <section className="card step" aria-labelledby="langkah-3">
        <h2 id="langkah-3">Periksa lalu simpan</h2>
        {rows.length === 0 ? <p className="muted">Hasil pemeriksaan akan muncul di sini. Buku yang sudah ada di katalog (ISBN sama, atau judul dan penulis sama) tidak akan ditambahkan lagi.</p> : (<>
          <div className="summary-pills">
            <span className="status-badge success">{baru.length} baru</span>
            <span className="status-badge warn">{rows.filter((r) => r.status === "Duplikat").length} duplikat</span>
            <span className="status-badge danger">{rows.filter((r) => r.status === "Tidak valid").length} tidak valid</span>
          </div>
          <div className="table-wrap"><table><thead><tr><th>Judul</th><th>Penulis</th><th>ISBN</th><th>Status</th><th>Keterangan</th></tr></thead>
            <tbody>{rows.map((r, i) => <tr key={i}><td>{r.title || "—"}</td><td>{r.author || "—"}</td><td>{r.isbn || "—"}</td><td><span className={`status-badge ${STATUS_TONE[r.status] ?? ""}`}>{r.status}</span></td><td className="muted">{r.reason}</td></tr>)}</tbody></table></div>
          <p className="action-row" style={{ marginTop: 14 }}>
            <button type="button" onClick={save} disabled={busy || baru.length === 0}><Icon name="cek" size={18} /> {busy ? "Menyimpan…" : `Tambahkan ${baru.length} buku baru`}</button>
            <button type="button" className="text" onClick={() => { setRows([]); setMsg(null); }}>Batal</button>
          </p>
        </>)}
        {msg && <div className={`callout ${msg.kind}`} role="status"><Icon name={msg.kind === "success" ? "cek" : "peringatan"} size={20} /><p>{msg.text}</p></div>}
      </section>
    </div>
  </>);
}
