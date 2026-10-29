"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import { ROLES as ROLE_NAMES, type Role } from "@/lib/types";

type MemberRow = { id: string; member_code: string; full_name: string; class_name?: string; role: Role; username?: string | null; nisn?: string | null; birth_date?: string | null; gender?: string | null; parent_name?: string | null; card_valid_until?: string | null };

// Daftar anggota dari API nyata. Server membatasi: Admin/Pustakawan
// melihat semua anggota sekolahnya, Anggota hanya melihat dirinya sendiri.
export default function Anggota() {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [state, setState] = useState<"loading" | "login" | "ready" | "error">("loading");
  const [isAdmin, setIsAdmin] = useState(false);
  const [isStaff, setIsStaff] = useState(false);
  const [formMsg, setFormMsg] = useState("");
  // Ubah anggota (Admin saja). Kata sandi baru bersifat opsional: bila
  // diisi, kata sandi lama pemiliknya diganti; kata sandi TIDAK PERNAH
  // ditampilkan kembali setelah disimpan. Kode anggota dan peran tidak
  // bisa diubah dari form ini.
  const [editing, setEditing] = useState<MemberRow | null>(null);
  const [editMsg, setEditMsg] = useState("");
  const [editBusy, setEditBusy] = useState(false);
  const saveEdit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); if (!editing) return; setEditMsg(""); setEditBusy(true);
    const fd = new FormData(e.currentTarget);
    const payload: Record<string, string> = {};
    for (const k of ["full_name", "class_name", "nisn", "birth_date", "gender", "parent_name", "username", "card_valid_until"]) {
      payload[k] = String(fd.get(k) ?? "").trim();
    }
    const pw = String(fd.get("password") ?? "");
    if (pw) payload.password = pw;
    const res = await fetch(`/api/members/${editing.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const j = await res.json().catch(() => ({}));
    setEditBusy(false);
    if (!res.ok) { setEditMsg(`Gagal: ${j.error ?? res.status}`); return; }
    if (j.member) setMembers((prev) => prev.map((m) => (m.id === editing.id ? { ...m, ...j.member } : m)));
    setEditMsg(pw
      ? `Tersimpan. Kata sandi baru sudah berlaku — berikan kata sandi baru itu kepada ${editing.full_name} (kata sandi tidak ditampilkan lagi di sini).`
      : "Tersimpan.");
    setEditing(null);
  };
  // Impor massal siswa (Admin saja). Kata sandi hasil impor TIDAK PERNAH
  // dirender di halaman ini — hanya tersedia lewat unduhan CSV sekali,
  // yang harus disimpan privat oleh admin, lalu dihapus dari layar.
  const [bulkText, setBulkText] = useState("");
  const [bulkMsg, setBulkMsg] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkRole, setBulkRole] = useState<"member" | "admin">("member");
  type BulkResult = { full_name: string; class_name: string; role?: string; member_code?: string; username?: string; password?: string; ok: boolean; error?: string };
  const [bulkResults, setBulkResults] = useState<BulkResult[] | null>(null);
  // Parser CSV sadar header. Mendukung dua format impor:
  // - Siswa: nama_lengkap,kelas,nisn,tanggal_lahir,jenis_kelamin,nama_orang_tua
  // - Guru-admin: nama_lengkap,nisn,tanggal_lahir,jenis_kelamin
  // Format lama 2 kolom (nama_lengkap,kelas) tetap diterima. Status
  // penerima MBG dan posisi TIDAK PERNAH dibaca dari CSV ini.
  type BulkRow = { full_name: string; class_name: string; nisn: string; birth_date: string; gender: string; parent_name: string };
  function parseBulkCsv(text: string): BulkRow[] {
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
    let start = 0; const idx: Record<string, number> = { nama: 0, kelas: 1, nisn: 2, tgl: 3, jk: 4, ortu: 5 };
    if (rows.length > 0 && (rows[0][0] ?? "").trim().toLowerCase() === "nama_lengkap") {
      start = 1;
      rows[0].forEach((h, i) => {
        const k = h.trim().toLowerCase();
        if (k === "nama_lengkap") idx.nama = i;
        else if (k === "kelas") idx.kelas = i;
        else if (k === "nisn") idx.nisn = i;
        else if (k === "tanggal_lahir") idx.tgl = i;
        else if (k === "jenis_kelamin") idx.jk = i;
        else if (k === "nama_orang_tua") idx.ortu = i;
      });
    }
    const get = (r: string[], i: number) => (r[i] ?? "").trim();
    return rows.slice(start).map((r) => ({
      full_name: get(r, idx.nama), class_name: get(r, idx.kelas),
      nisn: get(r, idx.nisn), birth_date: get(r, idx.tgl),
      gender: get(r, idx.jk), parent_name: get(r, idx.ortu),
    })).filter((s) => s.full_name !== "");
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
      const payload = bulkParsed.map((s) => ({ ...s, role: bulkRole }));
      const res = await fetch("/api/members/bulk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ students: payload }) });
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
    const lines = ["nama_lengkap,kelas,peran,kode_anggota,username,kata_sandi",
      ...bulkResults.filter((r) => r.ok).map((r) => [r.full_name, r.class_name, r.role ?? "", r.member_code ?? "", r.username ?? "", r.password ?? ""].map(esc).join(","))];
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
        if (me.ok) { const j = await me.json(); setIsAdmin(j.role === "admin"); setIsStaff(j.role === "admin" || j.role === "librarian"); }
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
    {isAdmin && (<div className="card"><h2>Impor massal anggota</h2>
      <p className="muted">Hanya Admin. Pilih jenis impor, unggah file CSV atau tempel daftarnya di bawah, lalu periksa pratinjau sebelum mengirim. Untuk tiap baris, sistem membuat profil (kode AG-xxxx otomatis, melewati AG-9001), username dari nama (nama.depan.nama.belakang, huruf kecil), kata sandi acak, dan akun loginnya. Kata sandi tidak ditampilkan di halaman ini — unduh CSV hasilnya dan simpan privat. Kolom detail (NISN/NIK, tanggal lahir, jenis kelamin, nama orang tua) hanya terlihat oleh pemilik profil dan staf; status penerima MBG dan posisi tidak pernah disimpan.</p>
      <label>Jenis impor <select value={bulkRole} onChange={(e) => setBulkRole(e.target.value as "member" | "admin")}>
        <option value="member">Siswa (peran Anggota)</option>
        <option value="admin">Guru (peran Admin)</option>
      </select></label>
      <p className="muted" style={{ marginTop: 8 }}>Format siswa: <code>nama_lengkap,kelas,nisn,tanggal_lahir,jenis_kelamin,nama_orang_tua</code> (tanggal YYYY-MM-DD). Format guru-admin: <code>nama_lengkap,nisn,tanggal_lahir,jenis_kelamin</code> (tanpa kelas). Format lama 2 kolom (nama,kelas) tetap diterima untuk siswa.</p>
      <label>File CSV <input type="file" accept=".csv,text/csv" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setBulkText(await f.text()); }} /></label>
      <label style={{ display: "block", marginTop: 12 }}>Atau tempel daftar CSV <textarea value={bulkText} onChange={(e) => setBulkText(e.target.value)} rows={6} placeholder={bulkRole === "admin" ? "nama_lengkap,nisn,tanggal_lahir,jenis_kelamin" : "nama_lengkap,kelas,nisn,tanggal_lahir,jenis_kelamin,nama_orang_tua"} /></label>
      {bulkParsed.length > 0 && (<div style={{ marginTop: 12 }}>
        <p><strong>Pratinjau:</strong> {bulkParsed.length} {bulkRole === "admin" ? "guru-admin" : "siswa"}{bulkRole === "member" ? ` — ${[...bulkPerClass.entries()].map(([k, v]) => `${k}: ${v}`).join(", ")}` : ""}</p>
        {bulkDupes.length > 0 && <p style={{ color: "#b3261e" }}>Peringatan: nama duplikat di daftar: {[...new Set(bulkDupes)].join(", ")} — baris duplikat terhadap anggota yang sudah ada akan ditolak server per baris.</p>}
        <button type="button" onClick={runBulkImport} disabled={bulkBusy}>{bulkBusy ? "Mengimpor…" : `Impor ${bulkParsed.length} ${bulkRole === "admin" ? "guru-admin" : "siswa"}`}</button>
      </div>)}
      {bulkMsg && <p>{bulkMsg}</p>}
      {bulkResults && (<div style={{ marginTop: 12 }}>
        <p><strong>Hasil impor:</strong> {bulkResults.filter((r) => r.ok).length} berhasil, {bulkResults.filter((r) => !r.ok).length} gagal. Kolom kata sandi sengaja tidak ditampilkan di sini.</p>
        <table><thead><tr><th>Nama</th><th>Kelas</th><th>Peran</th><th>Kode</th><th>Username</th><th>Status</th></tr></thead>
        <tbody>{bulkResults.map((r, i) => (<tr key={i}><td>{r.full_name}</td><td>{r.class_name || "—"}</td><td>{r.role === "admin" ? "Admin" : "Siswa"}</td><td>{r.member_code ?? "—"}</td><td>{r.username ?? "—"}</td><td>{r.ok ? "Berhasil" : `Gagal: ${r.error ?? ""}`}</td></tr>))}</tbody></table>
        <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
          <button type="button" onClick={downloadBulkCsv}>Unduh CSV akun (berisi kata sandi — simpan privat)</button>
          <button type="button" className="secondary" onClick={() => setBulkResults(null)}>Hapus hasil dari layar</button>
        </div>
      </div>)}
    </div>)}
    {editing && isAdmin && (<div className="card" id="form-ubah-anggota" style={{ scrollMarginTop: 96 }}><h2>Ubah anggota — {editing.full_name} ({editing.member_code})</h2>
      <p className="muted">Kode anggota dan peran tidak bisa diubah dari sini. Kolom kata sandi baru bersifat opsional: bila diisi (minimal 8 karakter), kata sandi lama pemiliknya langsung diganti — berikan kata sandi baru itu kepada pemiliknya, karena kata sandi tidak ditampilkan lagi setelah disimpan dan tidak tersimpan di aplikasi.</p>
      <form onSubmit={saveEdit} style={{ display: "grid", gap: 12, maxWidth: 520 }}>
        <label>Nama lengkap <input name="full_name" required defaultValue={editing.full_name} /></label>
        <label>Kelas <input name="class_name" defaultValue={editing.class_name ?? ""} placeholder="mis. 5A" /></label>
        <label>NISN (siswa) / NIK (guru) <input name="nisn" defaultValue={editing.nisn ?? ""} /></label>
        <label>Tanggal lahir <input name="birth_date" type="date" defaultValue={editing.birth_date ?? ""} /></label>
        <label>Jenis kelamin <select name="gender" defaultValue={editing.gender ?? ""}>
          <option value="">—</option><option value="Laki-laki">Laki-laki</option><option value="Perempuan">Perempuan</option>
        </select></label>
        <label>Nama orang tua/wali <input name="parent_name" defaultValue={editing.parent_name ?? ""} /></label>
        <label>Masa berlaku kartu (hingga 31 Desember tahun kelulusan) <input name="card_valid_until" type="date" defaultValue={editing.card_valid_until ?? ""} />
          <span className="muted">Kosongkan bila kartu tidak dibatasi masa berlakunya (misalnya untuk guru/admin). Kartu yang kedaluwarsa tidak bisa dipakai meminjam buku baru.</span></label>
        <label>Username akses login <input name="username" defaultValue={editing.username ?? ""} autoComplete="off" /></label>
        <label>Kata sandi baru (opsional, minimal 8 karakter — mengisi akan mengganti kata sandi lama) <input name="password" type="password" autoComplete="new-password" /></label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="submit" disabled={editBusy}>{editBusy ? "Menyimpan…" : "Simpan perubahan"}</button>
          <button type="button" className="secondary" onClick={() => { setEditing(null); setEditMsg(""); }}>Batal</button>
        </div>
        {editMsg && <p>{editMsg}</p>}
      </form></div>)}
    {isStaff && (<div className="card"><h2>Kartu anggota</h2>
      <p className="muted">Kartu berisi nama, NISN, username, nama sekolah, kode anggota, masa berlaku, dan QR kode anggota — tanpa kelas, tanggal lahir, nama orang tua, atau kata sandi. QR kartu mengkodekan kode AG-xxxx, jadi memindainya di Sirkulasi langsung mengisi kode anggota. Kartu yang kedaluwarsa tidak bisa dipakai meminjam buku baru. Halaman kartu dibuka di tab baru dengan tombol Cetak (window.print, hanya kartu yang tercetak).</p>
      <p style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Link href="/kartu?all=1" target="_blank" className="btn" style={{ textDecoration: "none" }}>Cetak semua kartu siswa</Link>
        {[...new Set(members.filter((m) => m.role === "member" && m.class_name).map((m) => m.class_name as string))].sort().map((k) => (
          <Link key={k} href={`/kartu?kelas=${encodeURIComponent(k)}`} target="_blank" className="btn secondary" style={{ textDecoration: "none" }}>Kelas {k}</Link>
        ))}
      </p>
    </div>)}
    <div className="card">{members.length === 0 ? <p>Belum ada anggota terdaftar.</p> :
      <table><thead><tr><th>Kode</th><th>Nama</th><th>Kelas</th><th>Peran</th>{isAdmin && <th>Aksi</th>}</tr></thead>
      <tbody>{members.map((m) => <tr key={m.id}><td><Link href={`/anggota/${m.member_code}`}>{m.member_code}</Link></td><td>{m.full_name}</td><td>{m.class_name || "—"}</td><td>{ROLE_NAMES[m.role]}</td>
        {isAdmin && <td style={{ whiteSpace: "nowrap" }}>
          <button type="button" className="secondary" onClick={() => {
            setEditing(m); setEditMsg("");
            // Form edit dirender di atas tabel — gulir otomatis ke sana dan
            // fokus ke kolom nama, supaya pengguna melihat form yang terbuka.
            requestAnimationFrame(() => {
              const el = document.getElementById("form-ubah-anggota");
              if (el) {
                el.scrollIntoView({ behavior: "smooth", block: "start" });
                const input = el.querySelector('input[name="full_name"]') as HTMLInputElement | null;
                if (input) window.setTimeout(() => input.focus({ preventScroll: true }), 450);
              }
            });
          }}>Ubah</button>
          {m.role === "member" && <span> <Link href={`/kartu?code=${m.member_code}`} target="_blank">Cetak kartu</Link></span>}
        </td>}</tr>)}</tbody></table>}</div>
  </>);
}
