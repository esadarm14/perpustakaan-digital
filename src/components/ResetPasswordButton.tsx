"use client";

import { useState } from "react";

type Props = { profileId: string; name: string; compact?: boolean };

// Tombol guru/pustakawan untuk mengembalikan kata sandi siswa ke kata
// sandi awal sekolah. Minta konfirmasi dulu karena kata sandi lama siswa
// langsung tidak berlaku.
export default function ResetPasswordButton({ profileId, name, compact = false }: Props) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [failed, setFailed] = useState(false);

  const reset = async () => {
    if (!window.confirm(`Kembalikan kata sandi ${name} ke kata sandi awal sekolah?\n\nKata sandi lamanya langsung tidak berlaku.`)) return;
    setBusy(true); setMsg(""); setFailed(false);
    try {
      const response = await fetch(`/api/members/${encodeURIComponent(profileId)}/reset-password`, { method: "POST" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) { setFailed(true); setMsg(result.error ?? `Gagal (${response.status}).`); }
      else setMsg(result.message ?? "Kata sandi sudah dikembalikan ke kata sandi awal.");
    } catch {
      setFailed(true); setMsg("Gagal terhubung. Periksa koneksi internet lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  if (compact) {
    return (
      <button type="button" className="secondary" onClick={reset} disabled={busy}
        title={msg || `Kembalikan kata sandi ${name} ke kata sandi awal`}>
        {busy ? "Mereset…" : msg ? (failed ? "Gagal" : "Sudah direset") : "Reset sandi"}
      </button>
    );
  }
  return (
    <div>
      <button type="button" className="secondary" onClick={reset} disabled={busy}>
        {busy ? "Mereset…" : "Reset ke kata sandi awal"}
      </button>
      {msg && <p role="status" className={failed ? "login-message error" : "login-message success"}>{msg}</p>}
    </div>
  );
}
