"use client";
import { useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import { createClient } from "@/lib/supabase/client";
export default function Login() {
  const [msg, setMsg] = useState("");
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const fd = new FormData(e.currentTarget);
    const sb = createClient();
    if (!sb) { setMsg("Supabase belum dikonfigurasi — login dinonaktifkan di mode demo. Lihat DEPLOY.md."); return; }
    const { error } = await sb.auth.signInWithPassword({ email: String(fd.get("email")), password: String(fd.get("password")) });
    setMsg(error ? `Gagal masuk: ${error.message}` : "Berhasil masuk. Lanjutkan ke katalog.");
  };
  return (<><h1>Masuk</h1><ConfigBanner />
    <div className="card"><form onSubmit={submit} style={{ display: "grid", gap: 12, maxWidth: 420 }}>
      <label>Email <input name="email" type="email" required /></label>
      <label>Kata sandi <input name="password" type="password" required autoComplete="current-password" /></label>
      <button type="submit">Masuk</button>{msg && <p>{msg}</p>}
    </form><p className="muted">Siswa yang belum tertaut: <Link href="/klaim">klaim kode anggota AG-xxxx</Link> setelah masuk.</p></div>
  </>);
}
