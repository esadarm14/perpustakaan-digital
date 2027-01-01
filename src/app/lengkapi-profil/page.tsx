"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import { createClient } from "@/lib/supabase/client";

type School = { id: string; name: string };

// Menghubungkan akun Google ke data siswa yang sudah didaftarkan sekolah
// (NISN + nama cocok). Halaman ini tidak pernah membuat anggota baru: orang
// luar tetap tamu yang hanya bisa melihat katalog.
export default function LengkapiProfil() {
  const [schools, setSchools] = useState<School[]>([]);
  const [checking, setChecking] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    (async () => {
      const sb = createClient();
      if (sb) {
        const { data: { user } } = await sb.auth.getUser();
        setLoggedIn(Boolean(user));
        if (user) {
          // Bila ternyata sudah punya profil, tidak perlu mengisi lagi.
          const me = await fetch("/api/me");
          if (me.ok && (await me.json()).role !== "guest") { window.location.href = "/profil"; return; }
        }
      }
      const res = await fetch("/api/schools-public");
      if (res.ok) setSchools((await res.json()).schools ?? []);
      setChecking(false);
    })();
  }, []);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setMsg("");
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/complete-profile", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: String(fd.get("full_name") ?? "").trim(),
        school_id: String(fd.get("school_id") ?? ""),
        member_code: String(fd.get("member_code") ?? "").replace(/[\s.-]/g, ""),
      }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { setMsg(`Gagal: ${j.error ?? res.status}`); return; }
    setMsg("Akunmu sudah terhubung. Mengarahkan…");
    window.setTimeout(() => { window.location.href = "/profil"; }, 1200);
  };
  if (checking) return (<><h1>Hubungkan NISN</h1><ConfigBanner /><div className="card"><p>Memeriksa…</p></div></>);
  if (!loggedIn) return (<><h1>Hubungkan NISN</h1><ConfigBanner /><div className="card"><p>Silakan <Link href="/login">masuk</Link> dulu (mis. lewat Google), lalu kembali ke halaman ini.</p></div></>);
  return (<><h1>Hubungkan NISN</h1><ConfigBanner />
    <div className="card">
      <p className="muted">Untuk siswa UPT SD Negeri Gunung Gede 03 yang belum pernah masuk dengan NISN. Setelah terhubung, kamu bisa melihat pinjaman dan rekomendasimu dengan akun Google ini. Bila sudah pernah masuk dengan NISN, pakai NISN dan kata sandimu di <Link href="/login">halaman masuk</Link>.</p>
      <form onSubmit={submit} style={{ display: "grid", gap: 12, maxWidth: 520 }}>
        <label>Nama lengkap (sama dengan data sekolah) <input name="full_name" autoComplete="name" required /></label>
        <label>Sekolah <select name="school_id" required defaultValue="">
          <option value="" disabled>Pilih sekolah…</option>
          {schools.map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}
        </select></label>
        <label>NISN <input name="member_code" inputMode="numeric" placeholder="10 digit NISN" required /></label>
        <button type="submit">Hubungkan akun</button>{msg && <p>{msg}</p>}
      </form>
      <p className="muted">Bukan siswa sekolah ini? Kamu tetap bisa melihat <Link href="/katalog">katalog buku</Link> sebagai tamu.</p>
    </div></>);
}
