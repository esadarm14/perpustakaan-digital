"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import PageHeader from "@/components/PageHeader";
import Icon from "@/components/Icon";
import BookCover from "@/components/BookCover";
import CoverUploader from "@/components/CoverUploader";
import { downloadFile, toCsv } from "@/lib/data";

interface Meta { title?: string; authors?: string[]; publisher?: string; cover?: string; source: string; }
type Msg = { kind: "info" | "success" | "warn" | "danger"; text: string } | null;

// Cari data buku dari ISBN (Open Library, lalu Google Books). Hasilnya
// dirapikan di formulir lalu disimpan lewat POST /api/books (staf saja;
// server membuat kode BK-xxxx). Bisa juga diunduh sebagai baris CSV.
export default function Pindai() {
  const [isbn, setIsbn] = useState(""); const [meta, setMeta] = useState<Meta | null>(null);
  const [msg, setMsg] = useState<Msg>(null); const [scanning, setScanning] = useState(false); const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ title: "", author: "", publisher: "", isbn: "", category: "", shelf: "", copies: "1" });
  const videoRef = useRef<HTMLVideoElement>(null);
  const activeRef = useRef(false);

  const stop = () => {
    activeRef.current = false; setScanning(false);
    const s = videoRef.current?.srcObject as MediaStream | null;
    s?.getTracks().forEach((t) => t.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
  };
  useEffect(() => () => stop(), []);

  const lookup = async (raw: string) => {
    const code = raw.replace(/[^0-9Xx]/g, "");
    if (code.length !== 10 && code.length !== 13) { setMsg({ kind: "warn", text: "ISBN terdiri dari 10 atau 13 angka. Periksa kembali." }); return; }
    setBusy(true); setMsg({ kind: "info", text: "Mencari data buku…" }); setMeta(null);
    try {
      const ol = await fetch(`https://openlibrary.org/isbn/${code}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      let found: Meta | null = null;
      if (ol?.title) found = { title: ol.title, authors: [], publisher: ol.publishers?.join(", "), cover: `https://covers.openlibrary.org/b/isbn/${code}-M.jpg`, source: "Open Library" };
      else {
        const gb = await fetch(`https://www.googleapis.com/books/v1/volumes?q=isbn:${code}`).then((r) => r.json()).catch(() => null);
        const item = gb?.items?.[0]?.volumeInfo;
        if (item?.title) found = { title: item.title, authors: item.authors, publisher: item.publisher, cover: item.imageLinks?.thumbnail?.replace("http://", "https://"), source: "Google Books" };
      }
      if (found) {
        setMeta(found);
        setForm((f) => ({ ...f, title: found!.title ?? "", author: found!.authors?.join(", ") ?? "", publisher: found!.publisher ?? "", isbn: code }));
        setMsg({ kind: "success", text: `Data ditemukan di ${found.source}. Periksa dan lengkapi di bawah.` });
      } else {
        setForm((f) => ({ ...f, isbn: code }));
        setMsg({ kind: "warn", text: "Data buku tidak ditemukan di katalog daring. Isi formulir di bawah secara manual." });
      }
    } catch { setMsg({ kind: "danger", text: "Tidak dapat terhubung ke katalog daring. Isi formulir di bawah secara manual." }); }
    finally { setBusy(false); }
  };

  const startCamera = async () => {
    const Detector = (window as unknown as { BarcodeDetector?: new () => { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
    if (!Detector) { setMsg({ kind: "warn", text: "Browser ini belum mendukung pemindaian kamera. Ketik ISBN secara manual." }); return; }
    try {
      setScanning(true); activeRef.current = true;
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      if (!videoRef.current) { stream.getTracks().forEach((t) => t.stop()); return; }
      videoRef.current.srcObject = stream; await videoRef.current.play();
      const detector = new Detector();
      const tick = async () => {
        if (!activeRef.current || !videoRef.current) return;
        const codes = await detector.detect(videoRef.current).catch(() => []);
        if (codes[0]?.rawValue) { const v = codes[0].rawValue; setIsbn(v); stop(); lookup(v); return; }
        requestAnimationFrame(tick);
      };
      tick();
    } catch { setMsg({ kind: "danger", text: "Kamera tidak dapat diakses. Ketik ISBN secara manual." }); stop(); }
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const [saveMsg, setSaveMsg] = useState<Msg>(null);
  const [saved, setSaved] = useState<{ id: string; code: string; title: string; author: string; category: string; suggested?: string; source?: string; coverUrl: string | null } | null>(null);
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setSaveMsg(null); setSaved(null); setBusy(true);
    try {
      const res = await fetch("/api/books", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, copies: Number(form.copies) || 1 }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { setSaveMsg({ kind: "danger", text: j.error ?? "Buku belum tersimpan. Coba lagi." }); return; }
      setSaved({
        id: j.book.id, code: j.book.code, title: j.book.title, author: j.book.author, category: j.book.category,
        // Sampul katalog daring hanya ditawarkan bila hasil pindai cocok dengan buku yang disimpan.
        suggested: meta?.cover && form.isbn ? meta.cover : undefined, source: meta?.source, coverUrl: null,
      });
      setForm({ title: "", author: "", publisher: "", isbn: "", category: form.category, shelf: form.shelf, copies: "1" });
      setIsbn(""); setMeta(null); setMsg(null);
    } catch { setSaveMsg({ kind: "danger", text: "Tidak dapat terhubung. Periksa koneksi internet lalu coba lagi." }); }
    finally { setBusy(false); }
  };
  const downloadCsv = () => {
    downloadFile(`buku-${form.isbn || "baru"}.csv`, toCsv([["judul", "penulis", "isbn", "kategori", "rak", "eksemplar", "penerbit", "seri"], [form.title, form.author, form.isbn, form.category, form.shelf, form.copies, form.publisher, ""]]));
  };

  return (<>
    <PageHeader icon="pindai" eyebrow="Tambah koleksi" title="Pindai ISBN" tone="secondary"
      description="Pindai barcode di sampul belakang buku atau ketik ISBN-nya untuk mengisi data buku secara otomatis." />
    <ConfigBanner />
    <div className="layout-2col">
      <section className="card" aria-labelledby="cari-isbn">
        <h2 id="cari-isbn" style={{ marginTop: 0 }}>1. Cari dengan ISBN</h2>
        <form onSubmit={(e) => { e.preventDefault(); lookup(isbn); }} className="form-stack">
          <div>
            <label htmlFor="isbn">ISBN</label>
            <div className="input-with-action">
              <input id="isbn" value={isbn} onChange={(e) => setIsbn(e.target.value)} placeholder="mis. 978602032478" inputMode="numeric" autoComplete="off" required />
              <button type="button" className="secondary icon-btn" onClick={scanning ? stop : startCamera} aria-label={scanning ? "Hentikan kamera" : "Pindai dengan kamera"}><Icon name={scanning ? "tutup" : "kamera"} size={20} /></button>
            </div>
            <span className="field-hint">13 angka di atas barcode, biasanya diawali 978 atau 979.</span>
          </div>
          <video ref={videoRef} className="scan-video" style={{ display: scanning ? "block" : "none" }} playsInline muted aria-label="Pratinjau kamera pemindai" />
          <button type="submit" disabled={busy}><Icon name="cari" size={18} /> {busy ? "Mencari…" : "Cari data buku"}</button>
          {msg && <div className={`callout ${msg.kind}`} role="status"><Icon name={msg.kind === "success" ? "cek" : msg.kind === "info" ? "info" : "peringatan"} size={20} /><p>{msg.text}</p></div>}
          {meta && (
            <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
              {meta.cover && /* eslint-disable-next-line @next/next/no-img-element */ <img src={meta.cover} alt={`Sampul ${meta.title}`} width={84} style={{ borderRadius: 8, boxShadow: "var(--md-sys-elevation-2)" }} />}
              <div><h3 style={{ marginTop: 0 }}>{meta.title}</h3><p className="muted">{[meta.authors?.join(", "), meta.publisher].filter(Boolean).join(" · ") || "Penulis belum diketahui"}</p></div>
            </div>
          )}
        </form>
      </section>

      <section className="card" aria-labelledby="data-buku">
        <h2 id="data-buku" style={{ marginTop: 0 }}>2. Lengkapi data buku</h2>
        <form onSubmit={save} className="form-grid">
          <label className="full" htmlFor="f-judul">Judul<input id="f-judul" value={form.title} onChange={set("title")} required /></label>
          <label className="full" htmlFor="f-penulis">Penulis<input id="f-penulis" value={form.author} onChange={set("author")} required /></label>
          <label htmlFor="f-penerbit">Penerbit<input id="f-penerbit" value={form.publisher} onChange={set("publisher")} /></label>
          <label htmlFor="f-isbn">ISBN<input id="f-isbn" value={form.isbn} onChange={set("isbn")} inputMode="numeric" /></label>
          <label htmlFor="f-kategori">Kategori<input id="f-kategori" value={form.category} onChange={set("category")} placeholder="mis. Fiksi" /></label>
          <label htmlFor="f-rak">Rak<input id="f-rak" value={form.shelf} onChange={set("shelf")} placeholder="mis. Rak A1" /></label>
          <label htmlFor="f-eks">Jumlah eksemplar<input id="f-eks" type="number" min={1} value={form.copies} onChange={set("copies")} /></label>
          <div className="full action-row">
            <button type="submit" disabled={busy}><Icon name="plus" size={18} /> Tambahkan ke katalog</button>
            <button type="button" className="outlined" onClick={downloadCsv} disabled={!form.title}><Icon name="unduh" size={18} /> Unduh CSV</button>
          </div>
          <p className="field-hint full" style={{ margin: 0 }}>Kode buku (BK-xxxx) dibuat otomatis. Punya banyak buku sekaligus? Gunakan halaman <Link href="/impor">Impor</Link>.</p>
        </form>
        {saveMsg && <div className={`callout ${saveMsg.kind}`} role="alert"><Icon name="peringatan" size={20} /><p>{saveMsg.text}</p></div>}
        {saved && (<>
          <div className="callout success" role="status"><Icon name="cek" size={20} /><p><strong>{saved.title}</strong> ditambahkan dengan kode {saved.code}. <Link href={`/buku/${saved.code}`}>Lihat & cetak label QR</Link></p></div>
          <div className="cover-panel" style={{ marginTop: 14 }}>
            <BookCover title={saved.title} author={saved.author} category={saved.category} coverUrl={saved.coverUrl} size="sm" />
            <div style={{ flex: 1, minWidth: 220 }}>
              <h3 style={{ marginTop: 0 }}>3. Foto sampul (opsional)</h3>
              <CoverUploader bookId={saved.id} hasCover={Boolean(saved.coverUrl)}
                suggestedUrl={saved.coverUrl ? null : saved.suggested} suggestedSource={saved.source}
                onChange={(url) => setSaved((s) => (s ? { ...s, coverUrl: url } : s))} />
            </div>
          </div>
        </>)}
      </section>
    </div>
  </>);
}
