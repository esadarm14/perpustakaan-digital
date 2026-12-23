"use client";
import { useEffect, useState } from "react";
import QRCodeLib from "qrcode";

export default function QRCode({ text, label }: { text: string; label: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => { QRCodeLib.toString(text, { type: "svg", margin: 1 }).then(setSvg).catch(() => setSvg("")); }, [text]);
  const download = () => {
    if (!svg) return;
    const blob = new Blob([svg], { type: "image/svg+xml" }); const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `${label}.svg`; a.click(); URL.revokeObjectURL(url);
  };
  return (
    <div>
      {svg ? <div dangerouslySetInnerHTML={{ __html: svg }} style={{ maxWidth: 200, background: "#fff", padding: 8, borderRadius: 12 }} role="img" aria-label={`Kode QR ${label}`} /> : <p className="muted">Membuat kode QR…</p>}
      <p className="action-row" style={{ marginTop: 12 }}><button type="button" onClick={download}>Unduh gambar QR</button>
      <button type="button" className="secondary" onClick={() => window.print()}>Cetak label</button></p>
      <p className="muted">Kode pada QR: {text}</p>
    </div>
  );
}
