"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import { ROLES as ROLE_NAMES, type Role } from "@/lib/types";

type MemberRow = { id: string; member_code: string; full_name: string; class_name?: string; role: Role };

// Daftar anggota dari API nyata. Server membatasi: Admin/Pustakawan
// melihat semua anggota sekolahnya, Anggota hanya melihat dirinya sendiri.
export default function Anggota() {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [state, setState] = useState<"loading" | "login" | "ready" | "error">("loading");
  const [isAdmin, setIsAdmin] = useState(false);
  const [formMsg, setFormMsg] = useState("");
  useEffect(() => {
    (async () => {
      const res = await fetch("/api/members");
      if (res.status === 401) { setState("login"); return; }
      if (!res.ok) { setState("error"); return; }
      setMembers((await res.json()).members ?? []);
      setState("ready");
    })();
    (async () => {
      try {
        const me = await fetch("/api/me");
        if (me.ok) { const j = await me.json(); setIsAdmin(j.role === "admin"); }
      } catch { /* peran tetap non-admin bila /api/me gagal */ }
    })();
  }, []);
  const addMember = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setFormMsg("");
    const fd = new FormData(e.currentTarget);
    const payload = {
      full_name: String(fd.get("full_name") ?? "").trim(),
      class_name: String(fd.get("class_name") ?? "").trim(),
      role: String(fd.get("role") ?? "member"),
      member_code: String(fd.get("member_code") ?? "").trim().toUpperCase(),
      username: String(fd.get("username") ?? "").trim(),
      password: String(fd.get("password") ?? ""),
    };
    const res = await fetch("/api/members", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { setFormMsg(`Gagal: ${j.error ?? res.status}`); return; }
    if (j.member) setMembers((prev) => [j.member, ...prev]);
    const madeUsername = String(payload.username);
    (e.currentTarget as HTMLFormElement).reset();
    setFormMsg(j.login_created
      ? `Berhasil dibuat: ${j.member.full_name} (${j.member.member_code}). Akses login sudah dibuat — berikan username "${madeUsername}" dan kata sandi yang Anda isi kepada pemiliknya (kata sandi tidak ditampilkan lagi di sini dan tidak tersimpan di aplikasi).`
      : `Berhasil dibuat: ${j.member.full_name} (${j.member.member_code}). Profil ini belum punya akun login — pemiliknya harus membuat akun login sendiri lalu menautkannya lewat klaim kode tersebut.`);
  };
  if (state === "loading") return (<><h1>Anggota</h1><ConfigBanner /><div className="card"><p>Memuat…</p></div></>);
  if (state === "login") return (<><h1>Anggota</h1><ConfigBanner /><div className="card"><p>Silakan <Link href="/login">masuk</Link> dulu.</p></div></>);
  if (state === "error") return (<><h1>Anggota</h1><ConfigBanner /><div className="card"><p>Gagal memuat daftar anggota.</p></div></>);
  return (<><h1>Anggota</h1><ConfigBanner />
    <p className="muted">Halaman ini untuk Admin/Pustakawan. Anggota biasa hanya melihat profil &amp; riwayatnya sendiri lewat API yang menegakkan peran di server.</p>
    {isAdmin && (<p style={{ margin: "4px 0 16px" }}>
      <a href="#tambah-admin" className="btn" style={{ display: "inline-block", textDecoration: "none" }}>＋ Tambah Admin</a>
      <span className="muted" style={{ marginLeft: 12 }}>Tambah admin, pustakawan, atau siswa baru lewat form di bawah.</span>
    </p>)}
    {isAdmin && (<div className="card" id="tambah-admin" style={{ scrollMarginTop: 96 }}><h2>Tambah anggota/admin</h2>
      <p className="muted">Hanya Admin yang bisa menambahkan. Kosongkan kode anggota untuk dibuat otomatis (AG-xxxx berikutnya yang belum dipakai di sekolah ini). Bila username dan kata sandi diisi (keduanya wajib), admin sekaligus membuatkan akses login untuk orang itu; bila dikosongkan, profil dibuat tanpa akun login dan pemiliknya menautkan sendiri lewat klaim kode AG-xxxx.</p>
      <form onSubmit={addMember} style={{ display: "grid", gap: 12, maxWidth: 520 }}>
        <label>Nama lengkap <input name="full_name" required /></label>
        <label>Kelas (untuk siswa, opsional) <input name="class_name" placeholder="mis. 5A" /></label>
        <label>Peran <select name="role" defaultValue="member">
          <option value="member">Anggota (Siswa)</option>
          <option value="librarian">Pustakawan</option>
          <option value="admin">Admin Perpustakaan</option>
        </select></label>
        <label>Kode anggota (opsional, kosong = otomatis) <input name="member_code" placeholder="AG-0001" /></label>
        <label>Username akses login (opsional, isi bersama kata sandi) <input name="username" placeholder="mis. budi.santoso" autoComplete="off" /></label>
        <label>Kata sandi akses login (opsional, minimal 8 karakter) <input name="password" type="password" autoComplete="new-password" /></label>
        <button type="submit">Tambah</button>{formMsg && <p>{formMsg}</p>}
      </form></div>)}
    <div className="card">{members.length === 0 ? <p>Belum ada anggota terdaftar.</p> :
      <table><thead><tr><th>Kode</th><th>Nama</th><th>Kelas</th><th>Peran</th></tr></thead>
      <tbody>{members.map((m) => <tr key={m.id}><td><Link href={`/anggota/${m.member_code}`}>{m.member_code}</Link></td><td>{m.full_name}</td><td>{m.class_name || "—"}</td><td>{ROLE_NAMES[m.role]}</td></tr>)}</tbody></table>}</div>
  </>);
}
