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
  // Impor massal siswa (Admin saja). Kata sandi hasil impor TIDAK PERNAH
  // dirender di halaman ini — hanya tersedia lewat unduhan CSV sekali,
  // yang harus disimpan privat oleh admin, lalu dihapus dari layar.
  const [bulkText, setBulkText] = useState("");
  const [bulkMsg, setBulkMsg] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  type BulkResult = { full_name: string; class_name: string; member_code?: string; username?: string; password?: string; ok: boolean; error?: string };
  const [bulkResults, setBulkResults] = useState<BulkResult[] | null>(null);
  function parseBulkCsv(text: string): { full_name: string; class_name: string }[] {
    const rows: string[][] = [];
    let cur = "", row: string[] = [], inQ = false;
    const pushRow = () => { row.push(cur); rows.push(row); row = []; cur = ""; };
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQ) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else inQ = false; } else cur += ch; }
      else if (ch === '"') inQ = true;
      else if (ch === ",") { row.push(cur); cur = ""; }
      else if (ch === "\n") pushRow();
      else if (ch !== "\r") cur += ch;
    }
    if (cur !== "" || row.length > 0) pushRow();
    return rows.map((r) => ({ full_name: (r[0] ?? "").trim(), class_name: (r[1] ?? "").trim() }))
      .filter((s, idx) => s.full_name !== "" && !(idx === 0 && s.full_name.toLowerCase() === "nama_lengkap"));
  }
  const bulkParsed = parseBulkCsv(bulkText);
  const bulkDupes = bulkParsed.map((s) => s.full_name.toLowerCase())
    .filter((n, i, a) => a.indexOf(n) !== i);
  const bulkPerClass = new Map<string, number>();
  bulkParsed.forEach((s) => bulkPerClass.set(s.class_name || "—", (bulkPerClass.get(s.class_name || "—") ?? 0) + 1));
  const runBulkImport = async () => {
    setBulkMsg(""); setBulkResults(null);
    if (bulkParsed.length === 0) { setBulkMsg("Tidak ada baris siswa untuk diimpor."); return; }
    setBulkBusy(true);
    try {
      const res = await fetch("/api/members/bulk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ students: bulkParsed }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { setBulkMsg(`Gagal: ${j.error ?? res.status}`); if (j.results) setBulkResults(j.results); return; }
      setBulkResults(j.results ?? []);
      setBulkMsg(`Impor selesai: ${j.success} berhasil, ${j.failed} gagal. Unduh CSV hasil di bawah — file itu berisi kata sandi, simpan privat dan jangan dibagikan di grup.`);
      const mres = await fetch("/api/members");
      if (mres.ok) setMembers((await mres.json()).members ?? []);
    } catch { setBulkMsg("Gagal menghubungi server."); } finally { setBulkBusy(false); }
  };
  const downloadBulkCsv = () => {
    if (!bulkResults) return;
    const esc = (v: string) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = ["nama_lengkap,kelas,kode_anggota,username,kata_sandi",
      ...bulkResults.filter((r) => r.ok).map((r) => [r.full_name, r.class_name, r.member_code ?? "", r.username ?? "", r.password ?? ""].map(esc).join(","))];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "akun-siswa-perpustakaan.csv"; a.click();
    URL.revokeObjectURL(a.href);
  };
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
    {isAdmin && (<div className="card"><h2>Impor massal siswa</h2>
      <p className="muted">Hanya Admin. Unggah file CSV dengan header <code>nama_lengkap,kelas</code> atau tempel daftarnya di bawah, lalu periksa pratinjau sebelum mengirim. Untuk tiap siswa, sistem membuat profil (kode AG-xxxx otomatis, melewati AG-9001), username dari nama, kata sandi acak, dan akun loginnya. Kata sandi tidak ditampilkan di halaman ini — unduh CSV hasilnya dan simpan privat.</p>
      <label>File CSV <input type="file" accept=".csv,text/csv" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setBulkText(await f.text()); }} /></label>
      <label style={{ display: "block", marginTop: 12 }}>Atau tempel daftar CSV <textarea value={bulkText} onChange={(e) => setBulkText(e.target.value)} rows={6} placeholder={"nama_lengkap,kelas\nALINSYA NURILAYANTI,I"} /></label>
      {bulkParsed.length > 0 && (<div style={{ marginTop: 12 }}>
        <p><strong>Pratinjau:</strong> {bulkParsed.length} siswa — {[...bulkPerClass.entries()].map(([k, v]) => `${k}: ${v}`).join(", ")}</p>
        {bulkDupes.length > 0 && <p style={{ color: "#b3261e" }}>Peringatan: nama duplikat di daftar: {[...new Set(bulkDupes)].join(", ")} — baris duplikat terhadap anggota yang sudah ada akan ditolak server per baris.</p>}
        <button type="button" onClick={runBulkImport} disabled={bulkBusy}>{bulkBusy ? "Mengimpor…" : `Impor ${bulkParsed.length} siswa`}</button>
      </div>)}
      {bulkMsg && <p>{bulkMsg}</p>}
      {bulkResults && (<div style={{ marginTop: 12 }}>
        <p><strong>Hasil impor:</strong> {bulkResults.filter((r) => r.ok).length} berhasil, {bulkResults.filter((r) => !r.ok).length} gagal. Kolom kata sandi sengaja tidak ditampilkan di sini.</p>
        <table><thead><tr><th>Nama</th><th>Kelas</th><th>Kode</th><th>Username</th><th>Status</th></tr></thead>
        <tbody>{bulkResults.map((r, i) => (<tr key={i}><td>{r.full_name}</td><td>{r.class_name}</td><td>{r.member_code ?? "—"}</td><td>{r.username ?? "—"}</td><td>{r.ok ? "Berhasil" : `Gagal: ${r.error ?? ""}`}</td></tr>))}</tbody></table>
        <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
          <button type="button" onClick={downloadBulkCsv}>Unduh CSV akun (berisi kata sandi — simpan privat)</button>
          <button type="button" className="secondary" onClick={() => setBulkResults(null)}>Hapus hasil dari layar</button>
        </div>
      </div>)}
    </div>)}
    <div className="card">{members.length === 0 ? <p>Belum ada anggota terdaftar.</p> :
      <table><thead><tr><th>Kode</th><th>Nama</th><th>Kelas</th><th>Peran</th></tr></thead>
      <tbody>{members.map((m) => <tr key={m.id}><td><Link href={`/anggota/${m.member_code}`}>{m.member_code}</Link></td><td>{m.full_name}</td><td>{m.class_name || "—"}</td><td>{ROLE_NAMES[m.role]}</td></tr>)}</tbody></table>}</div>
  </>);
}
