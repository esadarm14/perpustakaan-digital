"use client";

import { useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";

type Done = { full_name: string; username: string; member_code: string };

export default function Aktivasi() {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMsg("");
    const form = event.currentTarget;
    const fd = new FormData(form);
    const invitation_token = String(fd.get("invitation_token") ?? "").trim();
    const full_name = String(fd.get("full_name") ?? "").trim();
    const nisn = String(fd.get("nisn") ?? "").trim();
    const password = String(fd.get("password") ?? "");
    const password2 = String(fd.get("password2") ?? "");
    if (!invitation_token) { setMsg("Token undangan dari administrator wajib diisi."); return; }
    if (!full_name || !nisn) { setMsg("Nama lengkap dan NISN wajib diisi."); return; }
    if (password.length < 8) { setMsg("Kata sandi minimal 8 karakter."); return; }
    if (password !== password2) { setMsg("Ulangi kata sandi tidak sama. Ketik ulang keduanya."); return; }

    setBusy(true);
    try {
      const response = await fetch("/api/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invitation_token, full_name, nisn, password }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMsg(result.error ?? `Aktivasi belum berhasil (${response.status}).`);
        return;
      }
      setDone({ full_name: result.full_name, username: result.username, member_code: result.member_code });
      form.reset();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setMsg("Gagal menghubungi server. Periksa koneksi internet Anda.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>Aktivasi Akun Siswa</h1>
      <ConfigBanner />
      {done ? (
        <div className="card">
          <h2 style={{ marginTop: 0, color: "#146c2e" }}>Akun berhasil dibuat</h2>
          <p>Selamat datang, <strong>{done.full_name}</strong>. Simpan data masuk berikut:</p>
          <div style={{ display: "grid", gap: 8, maxWidth: 420, margin: "12px 0" }}>
            <p style={{ fontSize: 18, margin: 0 }}><strong>Username:</strong> <code style={{ fontSize: 20 }}>{done.username}</code></p>
            <p style={{ fontSize: 18, margin: 0 }}><strong>Kode anggota:</strong> <code style={{ fontSize: 20 }}>{done.member_code}</code></p>
          </div>
          <p className="muted">Token undangan sudah digunakan dan tidak dapat dipakai lagi. Catat username Anda; kode anggota dipakai saat meminjam buku.</p>
          <p><Link href="/login" className="btn" style={{ textDecoration: "none", display: "inline-block" }}>Masuk sekarang →</Link></p>
        </div>
      ) : (
        <div className="card">
          <p className="muted">
            Aktivasi memerlukan <strong>token undangan pribadi</strong> yang diterbitkan administrator sekolah. Token berlaku 7 hari dan hanya dapat digunakan sekali.
            Untuk memastikan undangan sampai ke siswa yang benar, nama dan NISN juga harus cocok dengan data sekolah.
          </p>
          <form onSubmit={submit} style={{ display: "grid", gap: 12, maxWidth: 440 }}>
            <label>Token undangan
              <input name="invitation_token" required autoComplete="off" autoCapitalize="off" spellCheck={false} />
            </label>
            <label>Nama lengkap (seperti tercatat di sekolah)
              <input name="full_name" required autoComplete="name" />
            </label>
            <label>NISN (lihat di kartu anggota)
              <input name="nisn" required inputMode="numeric" autoComplete="off" />
            </label>
            <label>Buat kata sandi (minimal 8 karakter)
              <input name="password" type="password" required autoComplete="new-password" minLength={8} />
            </label>
            <label>Ulangi kata sandi
              <input name="password2" type="password" required autoComplete="new-password" minLength={8} />
            </label>
            <button type="submit" disabled={busy}>{busy ? "Memproses…" : "Aktifkan akun saya"}</button>
            {msg && <p role="alert" style={{ color: "#b3261e", fontWeight: 600 }}>{msg}</p>}
          </form>
          <p className="muted" style={{ marginTop: 16 }}>Belum menerima token? Hubungi pustakawan/admin sekolah. Sudah punya akun? <Link href="/login">Masuk di sini</Link>.</p>
        </div>
      )}
    </>
  );
}
