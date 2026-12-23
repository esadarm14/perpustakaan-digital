"use client";

import { useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import SafeImage from "@/components/SafeImage";
import Illustration from "@/components/Illustration";
import { PixelMark } from "@/components/LogoPixel";
import { createClient } from "@/lib/supabase/client";
import { ROLES, type Role } from "@/lib/types";

type LoginMode = "admin" | "student";
const MODE_INFO: Record<LoginMode, { title: string; desc: string; target: string }> = {
  admin: { title: "Pengelola", desc: "Untuk administrator dan pustakawan.", target: "/sirkulasi" },
  student: { title: "Siswa", desc: "Untuk melihat katalog dan pinjaman Anda.", target: "/untukku" },
};
function targetForRole(role: Role): string { return role === "member" ? "/untukku" : "/sirkulasi"; }
function matchesMode(role: Role, mode: LoginMode): boolean {
  return mode === "student" ? role === "member" : role === "admin" || role === "librarian";
}

export default function Login() {
  const [mode, setMode] = useState<LoginMode>("student");
  const [msg, setMsg] = useState("");
  const [msgKind, setMsgKind] = useState<"info" | "error" | "success">("info");
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const showMsg = (text: string, kind: "info" | "error" | "success" = "info") => { setMsg(text); setMsgKind(kind); };

  const signInGoogle = async () => {
    const sb = createClient();
    if (!sb) { showMsg("Login belum tersedia karena aplikasi masih dalam mode demo.", "info"); return; }
    const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/auth/callback` } });
    if (error) showMsg("Masuk dengan Google belum tersedia. Coba username/email atau hubungi administrator.", "error");
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    try { await doSubmit(event.currentTarget); } finally { setBusy(false); }
  };
  const doSubmit = async (formEl: HTMLFormElement) => {
    const formData = new FormData(formEl);
    const sb = createClient();
    if (!sb) { showMsg("Login belum tersedia karena aplikasi masih dalam mode demo.", "info"); return; }
    const rawLogin = String(formData.get("email") ?? "").trim();
    let email = rawLogin;
    if (!rawLogin.includes("@")) {
      const response = await fetch("/api/auth/resolve-username", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: rawLogin }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 404) showMsg("Username tidak ditemukan. Periksa lagi atau hubungi administrator.", "error");
        else if (response.status === 409) showMsg("Username dipakai di lebih dari satu sekolah — masuk dengan email.", "error");
        else if (response.status === 400) showMsg("Username tidak valid. Periksa lagi.", "error");
        else showMsg("Layanan login bermasalah. Coba lagi nanti.", "error");
        return;
      }
      email = String(result.email ?? "");
    }
    const { error } = await sb.auth.signInWithPassword({ email, password: String(formData.get("password")) });
    if (error) {
      const message = error.message || "";
      if (message.includes("Invalid login credentials")) showMsg("Username/email atau kata sandi salah. Silakan coba lagi.", "error");
      else if (message.toLowerCase().includes("not confirmed") || message.toLowerCase().includes("not been confirmed")) showMsg("Akun ini belum dikonfirmasi. Hubungi administrator.", "error");
      else showMsg("Login belum berhasil. Coba lagi atau hubungi administrator.", "error");
      return;
    }
    const { data: { user } } = await sb.auth.getUser();
    if (!user) { showMsg("Sesi tidak ditemukan. Coba masuk lagi.", "error"); return; }
    const { data: profile } = await sb.from("profiles").select("role").eq("user_id", user.id).single();
    if (!profile) {
      showMsg("Profil belum ditautkan ke akun ini. Anda akan diarahkan untuk menautkannya.");
      window.setTimeout(() => { window.location.href = "/lengkapi-profil"; }, 1500);
      return;
    }
    const role = profile.role as Role;
    if (!matchesMode(role, mode)) {
      showMsg(`Akun ini terdaftar sebagai ${ROLES[role]}. Anda akan diarahkan ke area yang sesuai.`, "info");
      window.setTimeout(() => { window.location.href = targetForRole(role); }, 1500);
      return;
    }
    showMsg(`Berhasil masuk sebagai ${ROLES[role]}. Mengarahkan…`, "success");
    window.setTimeout(() => { window.location.href = MODE_INFO[mode].target; }, 500);
  };
  return (<div className="login-page">
    <Illustration name="masuk" className="login-art" />
    <div className="login-heading">
      <SafeImage src="/logo-mark.png" alt="" width={52} height={52} priority className="ill-tema-kaca" />
      <PixelMark size={56} className="ill-tema-blok" />
      <div><p className="home-eyebrow">PERPUSTAKAAN DIGITAL</p><h1>Masuk</h1></div>
    </div>
    <ConfigBanner />
    <section className="card login-card">
      <div className="login-tabs" role="tablist" aria-label="Pilih jenis akun">
        {(["student", "admin"] as LoginMode[]).map((item) => (
          <button key={item} type="button" role="tab" aria-selected={mode === item}
            className={mode === item ? "" : "secondary"}
            onClick={() => { setMode(item); setMsg(""); setMsgKind("info"); }}>
            {MODE_INFO[item].title}
          </button>
        ))}
      </div>
      <p className="muted login-mode-desc">{MODE_INFO[mode].desc}</p>
      <form onSubmit={submit} className="login-form">
        <label>Email atau username
          <input name="email" type="text" required autoComplete="username" placeholder="email atau username" />
        </label>
        <label htmlFor="password">Kata sandi</label>
        <div className="password-field" style={{ marginTop: -10 }}>
          <input id="password" name="password" type={showPw ? "text" : "password"} required autoComplete="current-password" />
          <button type="button" onClick={() => setShowPw(!showPw)} aria-pressed={showPw} aria-controls="password">{showPw ? "Sembunyikan" : "Tampilkan"}</button>
        </div>
        <button type="submit" disabled={busy}>{busy ? "Memeriksa…" : `Masuk sebagai ${MODE_INFO[mode].title}`}</button>
        <p className="login-forgot"><Link href="/lupa-password">Lupa kata sandi?</Link></p>
        {msg && <p role="alert" className={`login-message ${msgKind}`}>{msg}</p>}
      </form>
      <div className="login-google">
        <span className="login-divider">atau</span>
        <button type="button" className="secondary" onClick={signInGoogle}>Masuk dengan Google</button>
      </div>
      {mode === "student" ? (
        <div className="login-help">
          <p><strong>Siswa baru?</strong> <Link href="/aktivasi">Aktifkan akun dengan token undangan</Link>.</p>
          <p className="muted">Sudah punya akun tetapi profil belum tertaut? <Link href="/klaim">Tautkan kode anggota AG-xxxx</Link>.</p>
          <p className="muted">Akun siswa tanpa email pemulihan dapat dibantu reset oleh administrator sekolah.</p>
        </div>
      ) : (
        <p className="muted login-help">Belum punya akun pengelola? Minta administrator sekolah membuat dan menautkan akun Anda.</p>
      )}
    </section>
  </div>);
}
