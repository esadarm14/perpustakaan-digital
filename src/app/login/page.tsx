"use client";
import { useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import SafeImage from "@/components/SafeImage";
import { createClient } from "@/lib/supabase/client";
import { ROLES, type Role } from "@/lib/types";

type LoginMode = "admin" | "student";
const MODE_INFO: Record<LoginMode, { title: string; desc: string; target: string }> = {
  admin: {
    title: "Administrator",
    desc: "Untuk pengelola perpustakaan (Admin / Pustakawan). Setelah masuk, Anda diarahkan ke Sirkulasi untuk mengelola peminjaman dan pengembalian.",
    target: "/sirkulasi",
  },
  student: {
    title: "Siswa",
    desc: "Untuk siswa. Setelah masuk, Anda diarahkan ke Untukku untuk melihat rekomendasi buku dan riwayat peminjaman Anda.",
    target: "/untukku",
  },
};
function targetForRole(role: Role): string {
  return role === "member" ? "/untukku" : "/sirkulasi";
}
function matchesMode(role: Role, mode: LoginMode): boolean {
  return mode === "student" ? role === "member" : role === "admin" || role === "librarian";
}

export default function Login() {
  const [mode, setMode] = useState<LoginMode>("student");
  const [msg, setMsg] = useState("");
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const fd = new FormData(e.currentTarget);
    const sb = createClient();
    if (!sb) { setMsg("Supabase belum dikonfigurasi — login dinonaktifkan di mode demo. Lihat DEPLOY.md."); return; }
    const { error } = await sb.auth.signInWithPassword({ email: String(fd.get("email")), password: String(fd.get("password")) });
    if (error) { setMsg(`Gagal masuk: ${error.message}`); return; }
    // Pilihan di halaman ini hanya panduan UX: peran tetap dibaca dari
    // profil Supabase dan ditegakkan di server (src/lib/server/auth.ts).
    // Pilihan ini tidak mengubah peran dan tidak melewati RLS/API.
    const { data: { user } } = await sb.auth.getUser();
    if (!user) { setMsg("Gagal masuk: sesi tidak ditemukan. Coba masuk lagi."); return; }
    const { data: profile } = await sb.from("profiles").select("role").eq("user_id", user.id).single();
    if (!profile) {
      setMsg("Profil belum ditautkan ke akun ini. Anda akan diarahkan ke halaman klaim kode anggota.");
      // Muat ulang penuh (bukan router.push): komponen navigasi server
      // harus dirender ulang dengan sesi baru, supaya chip profil langsung
      // tampil di pojok kanan atas dan tidak tertinggal header lama.
      window.setTimeout(() => { window.location.href = "/klaim"; }, 1800);
      return;
    }
    const role = profile.role as Role;
    if (!matchesMode(role, mode)) {
      const correct = targetForRole(role);
      setMsg(`Akun ini terdaftar sebagai ${ROLES[role]} (${role}), bukan ${MODE_INFO[mode].title}. Anda akan diarahkan ke area yang sesuai peran Anda.`);
      window.setTimeout(() => { window.location.href = correct; }, 1800);
      return;
    }
    setMsg(`Berhasil masuk sebagai ${ROLES[role]}. Mengarahkan ke ${MODE_INFO[mode].title === "Administrator" ? "Sirkulasi" : "Untukku"}…`);
    window.setTimeout(() => { window.location.href = MODE_INFO[mode].target; }, 600);
  };
  return (<><h1>Masuk</h1><ConfigBanner />
    <div className="scene-3d"><SafeImage src="/images/hero-perpustakaan.webp" alt="Ruang perpustakaan sekolah yang terang dengan rak-rak buku dan meja baca" width={1200} height={500} priority className="login-img" /></div>
    <div className="card">
      <p className="muted">Pilih jenis login Anda. Pilihan ini hanya menentukan tujuan awal setelah masuk; jenis akun Anda tetap ditentukan oleh profil di server.</p>
      <div role="tablist" aria-label="Pilih jenis login" style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        {(["admin", "student"] as LoginMode[]).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={mode === m} className={mode === m ? "" : "secondary"} onClick={() => { setMode(m); setMsg(""); }}>
            {MODE_INFO[m].title}
          </button>
        ))}
      </div>
      <h2 style={{ marginTop: 0 }}>Login {MODE_INFO[mode].title}</h2>
      <p className="muted">{MODE_INFO[mode].desc}</p>
      <form onSubmit={submit} style={{ display: "grid", gap: 12, maxWidth: 420 }}>
        <label>Email <input name="email" type="email" required /></label>
        <label>Kata sandi <input name="password" type="password" required autoComplete="current-password" /></label>
        <button type="submit">Masuk sebagai {MODE_INFO[mode].title}</button>{msg && <p>{msg}</p>}
      </form>
      {mode === "student" && (
        <p className="muted">Siswa yang belum tertaut: <Link href="/klaim">klaim kode anggota AG-xxxx</Link> setelah masuk.</p>
      )}
      {mode === "admin" && (
        <p className="muted">Pengelola yang belum punya akun: minta akun dibuatkan oleh admin lewat Authentication Supabase, lalu ditautkan ke profil admin/pustakawan.</p>
      )}
    </div>
  </>);
}
