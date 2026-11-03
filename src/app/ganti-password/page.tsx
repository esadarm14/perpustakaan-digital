"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import { createClient } from "@/lib/supabase/client";

// Halaman ini butuh login. Mengganti kata sandi memakai
// supabase.auth.updateUser({ password }), sehingga berfungsi untuk akun
// email biasa, akun username (email sintetis internal), maupun akun
// Google. Kata sandi TIDAK PERNAH ditampilkan kembali atau disimpan di
// aplikasi — hanya dikirim langsung ke Supabase Auth.
export default function GantiPassword() {
  const [state, setState] = useState<"loading" | "ready" | "login">("loading");
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    (async () => {
      const sb = createClient();
      if (!sb) { setState("login"); return; }
      const { data: { user } } = await sb.auth.getUser();
      setState(user ? "ready" : "login");
    })();
  }, []);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setMsg(""); setOk(false);
    const fd = new FormData(e.currentTarget);
    const p1 = String(fd.get("password1") ?? "");
    const p2 = String(fd.get("password2") ?? "");
    if (p1.length < 8) { setMsg("Kata sandi baru minimal 8 karakter."); return; }
    if (p1 !== p2) { setMsg("Kedua kolom kata sandi harus sama persis. Silakan ketik ulang."); return; }
    const sb = createClient();
    if (!sb) { setMsg("Supabase belum dikonfigurasi — ganti kata sandi dinonaktifkan di mode demo."); return; }
    setBusy(true);
    const { error } = await sb.auth.updateUser({ password: p1 });
    setBusy(false);
    if (error) {
      setMsg(`Gagal mengganti kata sandi: ${error.message || "terjadi kesalahan. Coba masuk ulang lalu ulangi."}`);
      return;
    }
    setOk(true);
    setMsg("Kata sandi berhasil diganti. Mulai sekarang, masuk memakai kata sandi baru ini.");
    (e.currentTarget as HTMLFormElement).reset();
  };
  if (state === "loading") return (<><h1>Ganti Kata Sandi</h1><ConfigBanner /><div className="card"><p>Memuat…</p></div></>);
  if (state === "login") return (<><h1>Ganti Kata Sandi</h1><ConfigBanner />
    <div className="card"><p>Sesi pemulihan tidak ditemukan atau tautannya sudah kedaluwarsa. <Link href="/lupa-password">Minta tautan pemulihan baru</Link>, atau <Link href="/login">masuk</Link> bila Anda masih ingat kata sandi.</p></div></>);
  return (<><h1>Ganti Kata Sandi</h1><ConfigBanner />
    <div className="card">
      <p className="muted">Kata sandi baru minimal 8 karakter. Tautan pemulihan hanya dapat digunakan untuk akun yang memiliki email pemulihan yang bisa Anda akses.</p>
      <form onSubmit={submit} style={{ display: "grid", gap: 12, maxWidth: 420 }}>
        <label>Kata sandi baru <input name="password1" type="password" required autoComplete="new-password" /></label>
        <label>Ulangi kata sandi baru <input name="password2" type="password" required autoComplete="new-password" /></label>
        <button type="submit" disabled={busy}>{busy ? "Menyimpan…" : "Simpan kata sandi baru"}</button>
        {msg && (<p role="alert" style={ok ? { color: "#146c2e", fontWeight: 600 } : { color: "#b3261e", fontWeight: 600 }}>{msg}</p>)}
      </form>
      <p><Link href="/profil">← Kembali ke Profil</Link></p>
    </div>
  </>);
}
