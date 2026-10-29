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
      {svg ? <div dangerouslySetInnerHTML={{ __html: svg }} style={{ maxWidth: 220 }} /> : <p className="muted">QR sedang dibuat…</p>}
      <p><button type="button" onClick={download}>Unduh SVG</button>{" "}
      <button type="button" className="secondary" onClick={() => window.print()}>Cetak label</button></p>
      <p className="muted">Isi QR: {text}</p>
    </div>
  );
}
