"use client";
import { useState } from "react";
import ConfigBanner from "@/components/ConfigBanner";
export default function Klaim() {
  const [msg, setMsg] = useState("");
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const fd = new FormData(e.currentTarget); const code = String(fd.get("code")).trim().toUpperCase();
    if (!/^AG-\d{4}$/.test(code)) { setMsg("Format kode harus AG-xxxx (contoh: AG-0001)."); return; }
    const res = await fetch("/api/claim", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ member_code: code }) });
    const j = await res.json(); setMsg(res.ok ? `Profil tertaut ke ${code}.` : `Gagal: ${j.error ?? res.status}`);
  };
  return (<><h1>Klaim Kode Anggota</h1><ConfigBanner />
    <div className="card"><p>Siswa memasukkan kode AG-xxxx yang dibagikan pustakawan untuk menautkan akun login ke profil anggotanya. Satu kode hanya untuk satu akun.</p>
      <form onSubmit={submit} style={{ display: "grid", gap: 12, maxWidth: 420 }}>
        <label>Kode anggota <input name="code" placeholder="AG-0001" required /></label>
        <button type="submit">Tautkan profil saya</button>{msg && <p>{msg}</p>}
      </form></div>
  </>);
}
