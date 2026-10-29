"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";

// Halaman AKTIVASI AKUN SISWA (publik, tanpa login) — first-login
// self-service. Untuk siswa yang datanya sudah di-upload admin sebagai
// profil (kode AG-xxxx) tetapi belum punya akun login (user_id null).
//
// Siswa mengisi: sekolah, nama lengkap, NISN, dan kata sandi pilihannya
// sendiri. Sistem (POST /api/activate) memverifikasi nama + NISN,
// membuatkan username dari nama (unik per sekolah), membuat akun auth,
// dan menautkannya ke profil. Siswa HANYA membuat kata sandi — username
// dan kode anggota dibuatkan sistem dan ditampilkan sekali di layar
// sukses untuk disimpan.
//
// Keamanan: nama saja tidak cukup — NISN wajib sebagai faktor kedua
// agar orang iseng tidak bisa mengklaim data siswa lain dengan menebak
// nama. Email sintetis internal tidak pernah ditampilkan. Kata sandi
// tidak pernah disimpan di tabel/log/respons.
type School = { id: string; name: string };
type Done = { full_name: string; username: string; member_code: string };

export default function Aktivasi() {
  const [schools, setSchools] = useState<School[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch("/api/schools-public");
        if (r.ok) setSchools((await r.json()).schools ?? []);
      } catch { /* biarkan kosong; pesan validasi menanganinya */ }
    })();
  }, []);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setMsg("");
    const fd = new FormData(e.currentTarget);
    const school_id = String(fd.get("school_id") ?? "").trim();
    const full_name = String(fd.get("full_name") ?? "").trim();
    const nisn = String(fd.get("nisn") ?? "").trim();
    const password = String(fd.get("password") ?? "");
    const password2 = String(fd.get("password2") ?? "");
    if (!school_id) { setMsg("Pilih sekolah Anda."); return; }
    if (!full_name) { setMsg("Nama lengkap wajib diisi."); return; }
    if (!nisn) { setMsg("NISN wajib diisi — lihat di kartu anggota Anda."); return; }
    if (password.length < 8) { setMsg("Kata sandi minimal 8 karakter."); return; }
    if (password !== password2) { setMsg("Ulangi kata sandi tidak sama. Ketik ulang keduanya."); return; }
    setBusy(true);
    try {
      const res = await fetch("/api/activate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ school_id, full_name, nisn, password }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { setMsg(j.error ?? `Gagal (${res.status}).`); return; }
      setDone({ full_name: j.full_name, username: j.username, member_code: j.member_code });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch { setMsg("Gagal menghubungi server. Periksa koneksi internet Anda."); }
    finally { setBusy(false); }
  };

  return (<><h1>Aktivasi Akun Siswa</h1><ConfigBanner />
    {done ? (
      <div className="card">
        <h2 style={{ marginTop: 0, color: "#146c2e" }}>Akun berhasil dibuat! 🎉</h2>
        <p>Selamat datang, <strong>{done.full_name}</strong>. Simpan baik-baik data masuk Anda:</p>
        <div style={{ display: "grid", gap: 8, maxWidth: 420, margin: "12px 0" }}>
          <p style={{ fontSize: 18, margin: 0 }}><strong>Username:</strong> <code style={{ fontSize: 20 }}>{done.username}</code></p>
          <p style={{ fontSize: 18, margin: 0 }}><strong>Kode anggota:</strong> <code style={{ fontSize: 20 }}>{done.member_code}</code></p>
        </div>
        <p className="muted">Catat atau foto layar ini. Username dipakai untuk masuk; kode anggota dipakai untuk meminjam buku dan menautkan akun Google bila diperlukan.</p>
        <p><Link href="/login" className="btn" style={{ textDecoration: "none", display: "inline-block" }}>Masuk sekarang →</Link></p>
      </div>
    ) : (
      <div className="card">
        <p className="muted">
          Halaman ini untuk <strong>siswa yang datanya sudah didata sekolah tetapi belum punya akun masuk</strong>.
          Sistem akan mencocokkan nama dan NISN Anda dengan data sekolah, lalu <strong>membuatkan username dan menunjukkan kode anggota Anda</strong> —
          Anda <strong>hanya perlu membuat kata sandi sendiri</strong>.
        </p>
        <p className="muted">Siapkan kartu anggota Anda — <strong>NISN tertera di kartu</strong>. Nama harus ditulis persis seperti di kartu/data sekolah.</p>
        <form onSubmit={submit} style={{ display: "grid", gap: 12, maxWidth: 420 }}>
          <label>Sekolah
            <select name="school_id" required defaultValue="">
              <option value="" disabled>— Pilih sekolah —</option>
              {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label>Nama lengkap (persis seperti di data sekolah)
            <input name="full_name" required autoComplete="name" placeholder="mis. Budi Santoso" />
          </label>
          <label>NISN (lihat di kartu anggota)
            <input name="nisn" required inputMode="numeric" autoComplete="off" placeholder="mis. 0123456789" />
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
        <p className="muted" style={{ marginTop: 16 }}>Sudah punya akun? <Link href="/login">Masuk di sini</Link>. Data tidak ditemukan? Hubungi pustakawan/admin sekolah Anda.</p>
      </div>
    )}
  </>);
}
