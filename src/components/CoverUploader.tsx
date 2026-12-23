"use client";

import { useRef, useState } from "react";
import Icon from "./Icon";

type Props = {
  bookId: string;
  hasCover: boolean;
  onChange: (coverUrl: string | null) => void;
  // Sampul dari katalog daring (hasil pindai ISBN), bila ada.
  suggestedUrl?: string | null;
  suggestedSource?: string;
};

const MAX_SIDE = 900;

// Perkecil foto di browser sebelum diunggah: foto kamera HP bisa 5–12 MB,
// sampul cukup ±100–250 KB. Hasilnya JPEG, sisi terpanjang 900 px.
async function shrink(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Foto tidak dapat dibaca."));
      el.src = url;
    });
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Foto tidak dapat diproses.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob) throw new Error("Foto tidak dapat diproses.");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Unggah, ganti, atau hapus foto sampul buku (admin/pustakawan).
export default function CoverUploader({ bookId, hasCover, onChange, suggestedUrl, suggestedSource }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const send = async (init: RequestInit, done: string) => {
    setBusy(true); setMsg(null);
    try {
      const res = await fetch(`/api/books/${encodeURIComponent(bookId)}/cover`, init);
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { setMsg({ ok: false, text: j.error ?? `Gagal (${res.status}).` }); return; }
      onChange(j.cover_url ?? null);
      setMsg({ ok: true, text: done });
    } catch {
      setMsg({ ok: false, text: "Gagal terhubung. Periksa koneksi internet lalu coba lagi." });
    } finally {
      setBusy(false);
    }
  };

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) { setMsg({ ok: false, text: "Pilih file foto (JPG, PNG, atau WebP)." }); return; }
    let blob: Blob;
    try { blob = await shrink(file); } catch (err) { setMsg({ ok: false, text: (err as Error).message }); return; }
    const form = new FormData();
    form.append("file", blob, "sampul.jpg");
    await send({ method: "POST", body: form }, "Foto sampul tersimpan.");
  };

  return (
    <div className="cover-uploader">
      <input ref={input} type="file" accept="image/*" onChange={pick} hidden />
      <div className="action-row">
        <button type="button" onClick={() => input.current?.click()} disabled={busy}>
          <Icon name="kamera" size={18} /> {busy ? "Menyimpan…" : hasCover ? "Ganti foto sampul" : "Unggah foto sampul"}
        </button>
        {suggestedUrl && (
          <button type="button" className="secondary" disabled={busy}
            onClick={() => send({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ source_url: suggestedUrl }) }, `Sampul dari ${suggestedSource ?? "katalog daring"} tersimpan.`)}>
            Pakai sampul dari {suggestedSource ?? "katalog daring"}
          </button>
        )}
        {hasCover && (
          <button type="button" className="text" disabled={busy}
            onClick={() => { if (window.confirm("Hapus foto sampul dan kembali ke sampul otomatis?")) void send({ method: "DELETE" }, "Foto sampul dihapus."); }}>
            Hapus foto
          </button>
        )}
      </div>
      <p className="field-hint">Foto dari galeri atau kamera HP. Foto otomatis diperkecil sebelum diunggah.</p>
      {msg && <p role="status" className={`login-message ${msg.ok ? "success" : "error"}`}>{msg.text}</p>}
    </div>
  );
}
