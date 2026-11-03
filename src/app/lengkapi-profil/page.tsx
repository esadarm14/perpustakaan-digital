"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import { createClient } from "@/lib/supabase/client";

type School = { id: string; name: string };

// Lengkapi data diri untuk pengguna yang SUDAH login (mis. lewat Google)
// tetapi BELUM punya profil. Halaman ini TIDAK PERNAH membuat admin:
// profil baru yang dibuat dari sini selalu member, dan penautan kode
// AG-xxxx hanya boleh ke profil member kosong yang sudah dibuat admin.
// Akun staf harus ditautkan melalui proses administrator.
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
          if (me.ok) { window.location.href = "/profil"; return; }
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
        class_name: String(fd.get("class_name") ?? "").trim(),
        member_code: String(fd.get("member_code") ?? "").trim().toUpperCase(),
      }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { setMsg(`Gagal: ${j.error ?? res.status}`); return; }
    setMsg(`Profil berhasil dibuat (${j.member?.member_code ?? ""}). Mengarahkan…`);
    window.setTimeout(() => { window.location.href = "/profil"; }, 1200);
  };
  if (checking) return (<><h1>Lengkapi Data Diri</h1><ConfigBanner /><div className="card"><p>Memeriksa…</p></div></>);
  if (!loggedIn) return (<><h1>Lengkapi Data Diri</h1><ConfigBanner /><div className="card"><p>Silakan <Link href="/login">masuk</Link> dulu (mis. lewat Google), lalu kembali ke halaman ini untuk mengisi data diri.</p></div></>);
  return (<><h1>Lengkapi Data Diri</h1><ConfigBanner />
    <div className="card">
      <p className="muted">Akun Anda sudah masuk, tetapi belum punya profil perpustakaan. Isi data di bawah ini. Bila admin sudah memberikan kode anggota AG-xxxx kepada Anda, isi kode itu agar profil anggota Anda tertaut ke data yang sudah dibuat admin; bila tidak, profil anggota baru dan kode baru dibuat otomatis. Akun admin/pustakawan harus ditautkan oleh administrator.</p>
      <form onSubmit={submit} style={{ display: "grid", gap: 12, maxWidth: 520 }}>
        <label>Nama lengkap <input name="full_name" required /></label>
        <label>Sekolah <select name="school_id" required defaultValue="">
          <option value="" disabled>Pilih sekolah…</option>
          {schools.map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}
        </select></label>
        <label>Kelas (wajib untuk siswa) <input name="class_name" placeholder="mis. 5A" required /></label>
        <label>Kode anggota AG-xxxx (opsional, bila sudah diberikan admin) <input name="member_code" placeholder="AG-0001" /></label>
        <button type="submit">Simpan data diri</button>{msg && <p>{msg}</p>}
      </form>
      <p className="muted">Form ini hanya membuat atau menautkan profil anggota. Form ini tidak dapat memberikan peran admin atau pustakawan.</p>
    </div></>);
}
