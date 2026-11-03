"use client";

import { useState } from "react";

type Props = { profileId: string };

export default function ActivationInviteButton({ profileId }: Props) {
  const [token, setToken] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const issue = async () => {
    setBusy(true);
    setMessage("");
    setCopied(false);
    try {
      const response = await fetch(`/api/members/${encodeURIComponent(profileId)}/invite`, { method: "POST" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setToken("");
        setMessage(result.error ?? "Undangan tidak dapat dibuat.");
        return;
      }
      setToken(String(result.token ?? ""));
      setMessage("Token hanya ditampilkan di layar ini. Sampaikan kepada siswa/orang tua melalui kanal pribadi.");
    } catch {
      setToken("");
      setMessage("Gagal menghubungi server. Coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
    } catch {
      setMessage("Penyalinan otomatis gagal. Pilih lalu salin token secara manual.");
    }
  };

  return (
    <div style={{ marginTop: 16 }}>
      <button type="button" className="secondary" onClick={issue} disabled={busy}>
        {busy ? "Membuat undangan…" : token ? "Ganti token undangan" : "Buat undangan aktivasi sekali pakai"}
      </button>
      {token && (
        <div className="card" style={{ marginTop: 12 }}>
          <p><strong>Token undangan (berlaku 7 hari):</strong></p>
          <code style={{ display: "block", overflowWrap: "anywhere", padding: 10, background: "#f4f6f8" }}>{token}</code>
          <p><button type="button" onClick={copy}>{copied ? "Tersalin" : "Salin token"}</button></p>
          <p className="muted">Token lama langsung tidak berlaku setelah token baru dibuat. Jangan kirim token ke grup atau catatan publik.</p>
        </div>
      )}
      {message && <p role="status" className="muted">{message}</p>}
    </div>
  );
}
