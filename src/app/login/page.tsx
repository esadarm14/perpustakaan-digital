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
  const [msgKind, setMsgKind] = useState<"info" | "error" | "success">("info");
  // Pesan gagal login SELALU berbahasa Indonesia dan jelas; error mentah
  // Supabase (bahasa Inggris, mis. "Invalid login credentials") dipetakan
  // dulu, dan email sintetis internal tidak pernah ditampilkan.
  const showMsg = (text: string, kind: "info" | "error" | "success" = "info") => { setMsg(text); setMsgKind(kind); };
  const signInGoogle = async () => {
    const sb = createClient();
    if (!sb) { setMsg("Supabase belum dikonfigurasi — login dinonaktifkan di mode demo."); return; }
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) setMsg(`Gagal masuk dengan Google: ${error.message}`);
    // Bila provider Google belum diaktifkan di dasbor Supabase, Supabase
    // mengembalikan galat di sini — itu langkah dasbor, bukan bug kode.
  };
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const fd = new FormData(e.currentTarget);
    const sb = createClient();
    if (!sb) { setMsg("Supabase belum dikonfigurasi — login dinonaktifkan di mode demo. Lihat DEPLOY.md."); return; }
    // Masuk bisa memakai email ATAU username. Username dipetakan dulu ke
    // email sintetis internalnya lewat server (email sintetis itu tidak
    // pernah ditampilkan ke pengguna); kata sandi tetap diverifikasi
    // Supabase Auth seperti biasa.
    const rawLogin = String(fd.get("email") ?? "").trim();
    let email = rawLogin;
    if (!rawLogin.includes("@")) {
      const r = await fetch("/api/auth/resolve-username", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: rawLogin }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        // Login GAGAL total di sini: tidak ada redirect, tidak ada sesi.
        if (r.status === 404) showMsg("Username tidak ditemukan. Periksa lagi atau hubungi administrator.", "error");
        else if (r.status === 409) showMsg("Username dipakai di lebih dari satu sekolah — masuk dengan email.", "error");
        else if (r.status === 400) showMsg("Username tidak valid. Periksa lagi.", "error");
        else showMsg(j.error ? `Gagal masuk: ${j.error}` : "Layanan login bermasalah. Coba lagi nanti.", "error");
        return;
      }
      email = String(j.email ?? "");
    }
    const { error } = await sb.auth.signInWithPassword({ email, password: String(fd.get("password")) });
    if (error) {
      // Login GAGAL total di sini: tidak ada redirect, tidak ada sesi.
      const m = error.message || "";
      if (m.includes("Invalid login credentials")) showMsg("Username/email atau kata sandi salah. Silakan coba lagi.", "error");
      else if (m.toLowerCase().includes("not confirmed") || m.toLowerCase().includes("not been confirmed")) showMsg("Akun ini belum dikonfirmasi. Hubungi administrator.", "error");
      else showMsg(`Gagal masuk: ${m}`, "error");
      return;
    }
    // Pilihan di halaman ini hanya panduan UX: peran tetap dibaca dari
    // profil Supabase dan ditegakkan di server (src/lib/server/auth.ts).
    // Pilihan ini tidak mengubah peran dan tidak melewati RLS/API.
    const { data: { user } } = await sb.auth.getUser();
    if (!user) { showMsg("Gagal masuk: sesi tidak ditemukan. Coba masuk lagi.", "error"); return; }
    const { data: profile } = await sb.from("profiles").select("role").eq("user_id", user.id).single();
    if (!profile) {
      showMsg("Profil belum ditautkan ke akun ini. Anda akan diarahkan untuk melengkapi data diri.");
      // Muat ulang penuh (bukan router.push): komponen navigasi server
      // harus dirender ulang dengan sesi baru, supaya chip profil langsung
      // tampil di pojok kanan atas dan tidak tertinggal header lama.
      window.setTimeout(() => { window.location.href = "/lengkapi-profil"; }, 1800);
      return;
    }
    const role = profile.role as Role;
    if (!matchesMode(role, mode)) {
      const correct = targetForRole(role);
      showMsg(`Akun ini terdaftar sebagai ${ROLES[role]} (${role}), bukan ${MODE_INFO[mode].title}. Anda akan diarahkan ke area yang sesuai peran Anda.`);
      window.setTimeout(() => { window.location.href = correct; }, 1800);
      return;
    }
    showMsg(`Berhasil masuk sebagai ${ROLES[role]}. Mengarahkan ke ${MODE_INFO[mode].title === "Administrator" ? "Sirkulasi" : "Untukku"}…`, "success");
    window.setTimeout(() => { window.location.href = MODE_INFO[mode].target; }, 600);
  };
  return (<><h1>Masuk</h1><ConfigBanner />
    <div className="scene-3d"><SafeImage src="/images/hero-perpustakaan.webp" alt="Ruang perpustakaan sekolah yang terang dengan rak-rak buku dan meja baca" width={1200} height={500} priority className="login-img" /></div>
    <div style={{ textAlign: "center", margin: "4px 0 16px" }}>
      {/* Logo transparan berisi mark dan wordmark Digilit, proporsional di atas form. */}
      <SafeImage src="/logo-digilit.png" alt="Logo Digilit Perpustakaan Digital" width={220} height={82} priority />
    </div>
    <div className="card">
      <p className="muted">Pilih jenis login Anda. Pilihan ini hanya menentukan tujuan awal setelah masuk; jenis akun Anda tetap ditentukan oleh profil di server.</p>
      <div role="tablist" aria-label="Pilih jenis login" style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        {(["admin", "student"] as LoginMode[]).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={mode === m} className={mode === m ? "" : "secondary"} onClick={() => { setMode(m); setMsg(""); setMsgKind("info"); }}>
            {MODE_INFO[m].title}
          </button>
        ))}
      </div>
      <h2 style={{ marginTop: 0 }}>Login {MODE_INFO[mode].title}</h2>
      <p className="muted">{MODE_INFO[mode].desc}</p>
      <form onSubmit={submit} style={{ display: "grid", gap: 12, maxWidth: 420 }}>
        <label>Email atau username <input name="email" type="text" required autoComplete="username" placeholder="email atau username" /></label>
        <label>Kata sandi <input name="password" type="password" required autoComplete="current-password" /></label>
        <button type="submit">Masuk sebagai {MODE_INFO[mode].title}</button>
        {msg && (<p role="alert" style={msgKind === "error" ? { color: "#b3261e", fontWeight: 600 } : msgKind === "success" ? { color: "#146c2e", fontWeight: 600 } : undefined}>{msg}</p>)}
      </form>
      <div style={{ marginTop: 16, display: "grid", gap: 8, maxWidth: 420 }}>
        <button type="button" className="secondary" onClick={signInGoogle}>Masuk dengan Google</button>
        <p className="muted">Masuk dengan Google memakai akun Gmail Anda. Bila Anda belum punya profil perpustakaan, setelah masuk Anda akan diarahkan untuk melengkapi data diri.</p>
      </div>
      {mode === "student" && (<>
        <p className="muted">Siswa yang belum tertaut: <Link href="/klaim">klaim kode anggota AG-xxxx</Link> setelah masuk.</p>
        <p><strong>Siswa baru?</strong> Data Anda sudah didata sekolah tetapi belum punya akun masuk? <Link href="/aktivasi">Aktifkan akun Anda di sini →</Link> (cukup siapkan nama, NISN di kartu anggota, dan buat kata sandi sendiri).</p>
      </>)}
      {mode === "admin" && (
        <p className="muted">Pengelola yang belum punya akun: minta akun dibuatkan oleh admin lewat Authentication Supabase, lalu ditautkan ke profil admin/pustakawan.</p>
      )}
    </div>
  </>);
}
