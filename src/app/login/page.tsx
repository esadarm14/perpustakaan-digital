"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import SafeImage from "@/components/SafeImage";
import { createClient } from "@/lib/supabase/client";
import { ROLES, type Role } from "@/lib/types";

type LoginMode = "admin" | "student";
const MODE_INFO: Record<LoginMode, { title: string; desc: string; target: string }> = {
  admin: { title: "Pengelola", desc: "Untuk administrator dan pustakawan.", target: "/sirkulasi" },
  student: { title: "Siswa", desc: "Masuk dengan NISN untuk melihat pinjaman dan rekomendasi bacaanmu.", target: "/untukku" },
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

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("google") === "gagal") showMsg("Masuk dengan Google belum berhasil. Coba lagi.", "error");
  }, []);

  // Supabase menampilkan halaman galat mentah bila provider Google belum
  // diaktifkan di dasbor, jadi statusnya diperiksa dulu.
  const googleEnabled = async () => {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "" } });
      return !res.ok || (await res.json()).external?.google !== false;
    } catch { return true; }
  };
  const signInGoogle = async () => {
    const sb = createClient();
    if (!sb) { showMsg("Login belum tersedia karena aplikasi masih dalam mode demo.", "info"); return; }
    if (!(await googleEnabled())) { showMsg("Masuk dengan Google belum diaktifkan oleh pengelola situs.", "error"); return; }
    const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${window.location.origin}/auth/callback` } });
    if (error) showMsg("Masuk dengan Google belum tersedia. Coba username/email atau hubungi administrator.", "error");
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    try { await doSubmit(event.currentTarget); } finally { setBusy(false); }
  };
  // Siswa masuk dengan NISN. Proses masuk dijalankan di server
  // (/api/auth/nisn-login), yang juga membuatkan akun saat login pertama.
  const doStudentSubmit = async (formEl: HTMLFormElement) => {
    const formData = new FormData(formEl);
    if (!createClient()) { showMsg("Login belum tersedia karena aplikasi masih dalam mode demo.", "info"); return; }
    const response = await fetch("/api/auth/nisn-login", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nisn: String(formData.get("nisn") ?? ""), password: String(formData.get("password") ?? "") }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { showMsg(result.error ?? "Login belum berhasil. Coba lagi nanti.", "error"); return; }
    if (result.must_change_password) {
      showMsg("Berhasil masuk. Ganti dulu kata sandi awalmu agar akunmu aman…", "success");
      window.setTimeout(() => { window.location.href = "/ganti-password?awal=1"; }, 700);
      return;
    }
    showMsg("Berhasil masuk. Mengarahkan…", "success");
    window.setTimeout(() => { window.location.href = MODE_INFO.student.target; }, 500);
  };
  const doSubmit = async (formEl: HTMLFormElement) => {
    if (mode === "student") { await doStudentSubmit(formEl); return; }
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
      showMsg("Akun ini belum terdaftar sebagai pengelola. Anda masuk sebagai tamu.");
      window.setTimeout(() => { window.location.href = "/"; }, 1500);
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
    <ConfigBanner />
    <section className="card login-card">
      <div className="login-heading">
        <SafeImage src="/logo-mark.png" alt="" width={72} height={72} priority />
        <h1>Masuk ke DigiLit</h1>
        <p className="muted">Perpustakaan Digital UPT SD Negeri Gunung Gede 03</p>
      </div>
      <div className="login-tabs" role="tablist" aria-label="Pilih jenis akun">
        {(["student", "admin"] as LoginMode[]).map((item) => (
          <button key={item} type="button" role="tab" aria-selected={mode === item}
            onClick={() => { setMode(item); setMsg(""); setMsgKind("info"); }}>
            {MODE_INFO[item].title}
          </button>
        ))}
      </div>
      <p className="muted login-mode-desc">{MODE_INFO[mode].desc}</p>
      <form onSubmit={submit} className="login-form" key={mode}>
        {mode === "student" ? (
          <label>NISN
            <input name="nisn" type="text" inputMode="numeric" pattern="[0-9 ]*" required autoComplete="username" placeholder="10 digit NISN" />
          </label>
        ) : (
          <label>Email atau username
            <input name="email" type="text" required autoComplete="username" placeholder="email atau username" />
          </label>
        )}
        <label htmlFor="password">Kata sandi</label>
        <div className="password-field" style={{ marginTop: -10 }}>
          <input id="password" name="password" type={showPw ? "text" : "password"} required autoComplete="current-password" />
          <button type="button" onClick={() => setShowPw(!showPw)} aria-pressed={showPw} aria-controls="password">{showPw ? "Sembunyikan" : "Tampilkan"}</button>
        </div>
        <button type="submit" disabled={busy}>{busy ? "Memeriksa…" : `Masuk sebagai ${MODE_INFO[mode].title}`}</button>
        {mode === "admin" && <p className="login-forgot"><Link href="/lupa-password">Lupa kata sandi?</Link></p>}
        {msg && <p role="alert" className={`login-message ${msgKind}`}>{msg}</p>}
      </form>
      <div className="login-google">
        <span className="login-divider">atau</span>
        <button type="button" className="outlined" onClick={signInGoogle}>Masuk dengan Google</button>
        {mode === "student" && <p className="muted" style={{ margin: 0 }}>Untuk pengunjung yang ingin melihat katalog. Meminjam buku hanya untuk siswa yang punya NISN.</p>}
      </div>
      {mode === "student" ? (
        <div className="login-help">
          <p><strong>Siswa, pertama kali masuk?</strong> Pakai NISN dan kata sandi awal yang diberikan sekolah, lalu ganti kata sandimu.</p>
          <p className="muted"><strong>Lupa kata sandi?</strong> Minta guru atau pustakawan mengatur ulang kata sandimu.</p>
        </div>
      ) : <p className="muted login-help">Belum punya akun pengelola? Minta administrator sekolah membuat dan menautkan akun Anda.</p>}
    </section>
  </div>);
}
