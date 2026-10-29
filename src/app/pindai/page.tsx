"use client";
import { useRef, useState } from "react";
import ConfigBanner from "@/components/ConfigBanner";

interface Meta { title?: string; authors?: string[]; publisher?: string; cover?: string; source: string; }
export default function Pindai() {
  const [isbn, setIsbn] = useState(""); const [meta, setMeta] = useState<Meta | null>(null); const [msg, setMsg] = useState(""); const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const lookup = async (code: string) => {
    setMsg("Mencari di Open Library…"); setMeta(null);
    try {
      const ol = await fetch(`https://openlibrary.org/isbn/${code}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (ol?.title) { setMeta({ title: ol.title, authors: [], publisher: ol.publishers?.join(", "), cover: `https://covers.openlibrary.org/b/isbn/${code}-M.jpg`, source: "Open Library" }); setMsg(""); return; }
      setMsg("Tidak ada di Open Library, mencoba Google Books…");
      const gb = await fetch(`https://www.googleapis.com/books/v1/volumes?q=isbn:${code}`).then((r) => r.json()).catch(() => null);
      const item = gb?.items?.[0]?.volumeInfo;
      if (item?.title) { setMeta({ title: item.title, authors: item.authors, publisher: item.publisher, source: "Google Books" }); setMsg(""); }
      else setMsg("Tidak ditemukan. Isi formulir cepat di bawah.");
    } catch { setMsg("Gagal terhubung ke katalog daring. Isi formulir cepat di bawah."); }
  };
  const startCamera = async () => {
    // BarcodeDetector hanya ada di sebagian browser; bila tidak ada, pakai input manual.
    const Detector = (window as unknown as { BarcodeDetector?: new () => { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
    if (!Detector) { setMsg("Pemindai kamera tidak tersedia di browser ini — gunakan input manual di atas."); return; }
    try {
      setScanning(true); const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
      const detector = new Detector();
      const tick = async () => { if (!videoRef.current) return; const codes = await detector.detect(videoRef.current).catch(() => []); if (codes[0]?.rawValue) { setIsbn(codes[0].rawValue); setScanning(false); stream.getTracks().forEach((t) => t.stop()); lookup(codes[0].rawValue); } else if (scanning) requestAnimationFrame(tick); };
      tick();
    } catch { setMsg("Kamera tidak dapat diakses. Gunakan input manual."); setScanning(false); }
  };
  return (<><h1>Pindai ISBN</h1><ConfigBanner />
    <div className="card"><label>ISBN (ketik manual atau pindai) <input value={isbn} onChange={(e) => setIsbn(e.target.value)} placeholder="978…" /></label>
      <p><button type="button" onClick={() => lookup(isbn)}>Cari metadata</button> <button type="button" className="secondary" onClick={startCamera}>📷 Pindai dengan kamera</button></p>
      {scanning && <video ref={videoRef} style={{ width: "100%", maxWidth: 480 }} playsInline muted />}
      {msg && <p>{msg}</p>}
      {meta && <div><h3>{meta.title}</h3><p className="muted">{meta.authors?.join(", ")} · {meta.publisher} · Sumber: {meta.source}</p>{meta.cover && <img src={meta.cover} alt="Sampul buku" width={120} />}</div>}
    </div>
    <div className="card"><h2>Formulir cepat (fallback)</h2><p className="muted">Bila metadata tidak ditemukan, isi manual lalu simpan lewat halaman Impor / API buku (admin &amp; pustakawan).</p>
      <form onSubmit={(e) => { e.preventDefault(); setMsg("Data cepat siap disalin ke Impor (mode demo tidak menulis ke database)."); }} style={{ display: "grid", gap: 10, maxWidth: 480 }}>
        <input name="title" placeholder="Judul" defaultValue={meta?.title ?? ""} required /><input name="author" placeholder="Penulis" defaultValue={meta?.authors?.join(", ") ?? ""} required /><input name="isbn" placeholder="ISBN" defaultValue={isbn} /><button type="submit">Simpan cepat</button>
      </form></div>
  </>);
}
