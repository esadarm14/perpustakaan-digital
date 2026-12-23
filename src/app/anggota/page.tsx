"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import PageHeader from "@/components/PageHeader";
import Icon from "@/components/Icon";
import { SkeletonBlock } from "@/components/Skeleton";
import ResetPasswordButton from "@/components/ResetPasswordButton";
import { ROLES as ROLE_NAMES, type Role } from "@/lib/types";

function memberInitials(name: string) {
  const p = name.trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase() || "?";
}
// Buka panel lipat (details) lalu gulir ke sana.
function openPanel(id: string) {
  const el = document.getElementById(id) as HTMLDetailsElement | null;
  if (!el) return;
  el.open = true;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
}

type MemberRow = { id: string; member_code: string; full_name: string; class_name?: string; role: Role; username?: string | null; user_id?: string | null; nisn?: string | null; birth_date?: string | null; gender?: string | null; parent_name?: string | null; card_valid_until?: string | null };

// Daftar anggota dari API nyata. Server membatasi: Admin/Pustakawan
// melihat semua anggota sekolahnya, Anggota hanya melihat dirinya sendiri.
export default function Anggota() {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [state, setState] = useState<"loading" | "login" | "ready" | "error">("loading");
  const [isAdmin, setIsAdmin] = useState(false);
  const [isStaff, setIsStaff] = useState(false);
  const [formMsg, setFormMsg] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"semua" | Role>("semua");
  const [classFilter, setClassFilter] = useState("semua");
  const [shownCount, setShownCount] = useState(50);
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
  const [bulkRole, setBulkRole] = useState<"member" | "librarian">("member");
  type BulkResult = { full_name: string; class_name: string; role?: string; member_code?: string; username?: string; nisn?: string; password?: string; ok: boolean; error?: string };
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
    let start = 0; let idx: Record<string, number> = { nama: 0, kelas: 1, nisn: 2, tgl: 3, jk: 4, ortu: 5 };
    if (rows.length > 0 && (rows[0][0] ?? "").trim().toLowerCase() === "nama_lengkap") {
      // Dengan baris judul, kolom yang TIDAK disebut dibiarkan kosong (-1).
      // Dulu posisi bawaan tetap dipakai, sehingga file guru tanpa kolom
      // "kelas" mengisi kelas dengan NIK dari kolom ke-2.
      start = 1; idx = { nama: -1, kelas: -1, nisn: -1, tgl: -1, jk: -1, ortu: -1 };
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
    const get = (r: string[], i: number) => (i < 0 ? "" : (r[i] ?? "").trim());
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
      setBulkMsg(bulkRole === "librarian"
        ? `Impor selesai: ${j.success} berhasil, ${j.failed} gagal. Unduh daftar akun di bawah untuk dibagikan ke pemiliknya.`
        : `Impor selesai: ${j.success} berhasil, ${j.failed} gagal. Siswa yang berhasil bisa langsung masuk dengan NISN dan kata sandi awal sekolah.`);
      const mres = await fetch("/api/members");
      if (mres.ok) setMembers((await mres.json()).members ?? []);
    } catch { setBulkMsg("Gagal terhubung. Periksa koneksi internet lalu coba lagi."); } finally { setBulkBusy(false); }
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
  useEffect(() => {
    // Tautan menu "Tambah Admin" (/anggota#panel-tambah) membuka panelnya.
    if (state !== "ready" || !isAdmin) return;
    const id = window.location.hash.slice(1);
    if (id === "panel-tambah" || id === "panel-impor" || id === "tambah-admin") openPanel(id === "tambah-admin" ? "panel-tambah" : id);
  }, [state, isAdmin]);
  const addMember = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setFormMsg("");
    const form = e.currentTarget;
    const fd = new FormData(form);
    const payload = {
      full_name: String(fd.get("full_name") ?? "").trim(),
      class_name: String(fd.get("class_name") ?? "").trim(),
      role: String(fd.get("role") ?? "member"),
      member_code: String(fd.get("member_code") ?? "").trim().toUpperCase(),
      nisn: String(fd.get("nisn") ?? "").trim(),
      username: String(fd.get("username") ?? "").trim(),
      password: String(fd.get("password") ?? ""),
    };
    const res = await fetch("/api/members", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { setFormMsg(`Gagal: ${j.error ?? res.status}`); return; }
    if (j.member) setMembers((prev) => [j.member, ...prev]);
    const madeUsername = String(payload.username);
    form.reset();
    setFormMsg(j.login_created
      ? `${j.member.full_name} (${j.member.member_code}) berhasil ditambahkan. Sampaikan username "${madeUsername}" dan kata sandinya kepada pemilik akun — kata sandi tidak ditampilkan lagi.`
      : j.member.role === "member"
        ? `${j.member.full_name} (${j.member.member_code}) berhasil ditambahkan. Ia bisa langsung masuk dengan NISN ${j.member.nisn} dan kata sandi awal sekolah.`
        : `${j.member.full_name} (${j.member.member_code}) berhasil ditambahkan tanpa akses login. Isi username dan kata sandi lewat tombol Ubah bila ia perlu masuk.`);
  };
  const header = (
    <PageHeader icon="anggota" eyebrow="Pengelolaan" title="Anggota"
      description="Daftar siswa, guru, dan pustakawan sekolah. Cari, ubah data, dan cetak kartu anggota."
      actions={isAdmin ? (<>
        <button type="button" onClick={() => openPanel("panel-tambah")}><Icon name="plus" size={18} /> Tambah anggota</button>
        <button type="button" className="secondary" onClick={() => openPanel("panel-impor")}><Icon name="impor" size={18} /> Impor massal</button>
      </>) : undefined} />
  );
  if (state === "loading") return (<>{header}<ConfigBanner /><SkeletonBlock lines={5} /></>);
  if (state === "login") return (<>{header}<ConfigBanner /><div className="card empty-state"><h2>Masuk untuk melihat anggota</h2><Link className="btn" href="/login">Masuk</Link></div></>);
  if (state === "error") return (<>{header}<ConfigBanner /><div className="callout danger" role="alert"><Icon name="peringatan" size={20} /><p>Daftar anggota belum dapat dimuat. Muat ulang halaman.</p></div></>);

  const classes = [...new Set(members.filter((m) => m.class_name).map((m) => m.class_name as string))].sort();
  const mq = memberSearch.trim().toLowerCase();
  const visible = members.filter((m) =>
    (!mq || `${m.full_name} ${m.member_code} ${m.username ?? ""} ${m.nisn ?? ""}`.toLowerCase().includes(mq))
    && (roleFilter === "semua" || m.role === roleFilter)
    && (classFilter === "semua" || m.class_name === classFilter));
  const counts = { member: members.filter((m) => m.role === "member").length, staff: members.filter((m) => m.role !== "member").length };

  return (<>{header}<ConfigBanner />
    <section className="stat-tiles" aria-label="Ringkasan anggota">
      <div className="stat-tile"><span className="page-header-icon tone-primary"><Icon name="anggota" /></span><span><span className="stat-tile-value">{counts.member}</span><span className="stat-tile-label">Siswa</span></span></div>
      <div className="stat-tile"><span className="page-header-icon tone-secondary"><Icon name="sekolah" /></span><span><span className="stat-tile-value">{counts.staff}</span><span className="stat-tile-label">Guru &amp; pustakawan</span></span></div>
      <div className="stat-tile"><span className="page-header-icon tone-tertiary"><Icon name="rak" /></span><span><span className="stat-tile-value">{classes.length}</span><span className="stat-tile-label">Kelas</span></span></div>
    </section>

    {editing && isAdmin && (<section className="card" id="form-ubah-anggota" style={{ scrollMarginTop: 96 }} aria-labelledby="judul-ubah">
      <div className="section-head"><div><p className="eyebrow">Ubah data</p><h2 id="judul-ubah">{editing.full_name} <span className="code-tag">{editing.member_code}</span></h2></div>
        <button type="button" className="text" onClick={() => { setEditing(null); setEditMsg(""); }} aria-label="Tutup formulir"><Icon name="tutup" size={20} /></button></div>
      <form onSubmit={saveEdit} className="form-grid">
        <label>Nama lengkap <input name="full_name" required defaultValue={editing.full_name} /></label>
        <label>Kelas <input name="class_name" defaultValue={editing.class_name ?? ""} placeholder="mis. 5A" /></label>
        <label>NISN (siswa) / NIK (guru) <input name="nisn" defaultValue={editing.nisn ?? ""} inputMode="numeric" /></label>
        <label>Tanggal lahir <input name="birth_date" type="date" defaultValue={editing.birth_date ?? ""} /></label>
        <label>Jenis kelamin <select name="gender" defaultValue={editing.gender ?? ""}>
          <option value="">—</option><option value="Laki-laki">Laki-laki</option><option value="Perempuan">Perempuan</option>
        </select></label>
        <label>Nama orang tua/wali <input name="parent_name" defaultValue={editing.parent_name ?? ""} /></label>
        <label>Kartu berlaku sampai <input name="card_valid_until" type="date" defaultValue={editing.card_valid_until ?? ""} />
          <span className="field-hint">Kosongkan untuk guru/admin. Kartu kedaluwarsa tidak bisa dipakai meminjam.</span></label>
        <label>Username <input name="username" defaultValue={editing.username ?? ""} autoComplete="off" /></label>
        <label className="full">Kata sandi baru <input name="password" type="password" autoComplete="new-password" minLength={8} />
          <span className="field-hint">Opsional, minimal 8 karakter. Bila diisi, kata sandi lama langsung diganti — sampaikan kata sandi baru ke pemiliknya karena tidak akan ditampilkan lagi.</span></label>
        <div className="full action-row">
          <button type="submit" disabled={editBusy}>{editBusy ? "Menyimpan…" : "Simpan perubahan"}</button>
          <button type="button" className="secondary" onClick={() => { setEditing(null); setEditMsg(""); }}>Batal</button>
        </div>
        <p className="field-hint full">Kode anggota dan peran tidak dapat diubah.</p>
      </form></section>)}
    {editMsg && <div className={`callout ${editMsg.startsWith("Gagal") ? "danger" : "success"}`} role="status"><Icon name={editMsg.startsWith("Gagal") ? "peringatan" : "cek"} size={20} /><p>{editMsg}</p></div>}

    <section className="card" aria-labelledby="daftar-anggota">
      <h2 id="daftar-anggota" className="sr-only">Daftar anggota</h2>
      <div className="toolbar">
        <div className="search-wrap"><Icon name="cari" size={20} />
          <input className="search" type="search" placeholder="Cari nama, kode AG-xxxx, username, atau NISN…" value={memberSearch} onChange={(e) => setMemberSearch(e.target.value)} aria-label="Cari anggota" /></div>
        <label>Peran<select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}>
          <option value="semua">Semua</option><option value="member">Siswa</option><option value="librarian">Pustakawan</option><option value="admin">Admin</option>
        </select></label>
        <label>Kelas<select value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
          <option value="semua">Semua</option>{classes.map((c) => <option key={c} value={c}>{c}</option>)}
        </select></label>
      </div>
      <p className="result-count" aria-live="polite">{visible.length} dari {members.length} anggota</p>
      {members.length === 0 ? <div className="empty-state"><h3>Belum ada anggota</h3><p className="muted">{isAdmin ? "Tambahkan anggota satu per satu atau impor dari file CSV." : "Anggota yang didaftarkan admin akan muncul di sini."}</p></div>
        : visible.length === 0 ? <div className="empty-state"><h3>Tidak ada yang cocok</h3><p className="muted">Coba kata kunci atau filter lain.</p></div> :
      <div className="table-wrap"><table><thead><tr><th>Nama</th><th>Kode</th><th>Kelas</th><th>Peran</th>{isStaff && <th style={{ textAlign: "right" }}>Aksi</th>}</tr></thead>
      <tbody>{visible.slice(0, shownCount).map((m) => <tr key={m.id}>
        <td><span className="member-cell"><span className="avatar" aria-hidden="true">{memberInitials(m.full_name)}</span><Link href={`/anggota/${m.member_code}`}><strong>{m.full_name}</strong></Link></span></td>
        <td><span className="code-tag">{m.member_code}</span></td><td>{m.class_name || "—"}</td><td>{ROLE_NAMES[m.role]}</td>
        {isStaff && <td><div className="row-actions">
          {isAdmin && <button type="button" className="secondary" onClick={() => {
            setEditing(m); setEditMsg("");
            requestAnimationFrame(() => {
              const el = document.getElementById("form-ubah-anggota");
              if (el) {
                el.scrollIntoView({ behavior: "smooth", block: "start" });
                const input = el.querySelector('input[name="full_name"]') as HTMLInputElement | null;
                if (input) window.setTimeout(() => input.focus({ preventScroll: true }), 450);
              }
            });
          }}><Icon name="edit" size={16} /> Ubah</button>}
          {m.role === "member" && m.user_id && <ResetPasswordButton compact profileId={m.id} name={m.full_name} />}
          {m.role === "member" && <Link className="btn outlined" href={`/kartu?code=${m.member_code}`} target="_blank"><Icon name="kartu" size={16} /> Kartu</Link>}
        </div></td>}</tr>)}</tbody></table></div>}
      {visible.length > shownCount && <p style={{ textAlign: "center" }}><button type="button" className="secondary" onClick={() => setShownCount((n) => n + 50)}>Tampilkan {Math.min(50, visible.length - shownCount)} lagi</button></p>}
    </section>

    {isStaff && (<details className="panel" id="panel-kartu">
      <summary><span className="page-header-icon tone-tertiary"><Icon name="cetak" size={20} /></span>
        <span className="grow">Cetak kartu anggota<span className="sub">Kartu berisi QR kode anggota untuk dipindai di Sirkulasi.</span></span></summary>
      <div className="panel-body">
        <p className="muted" style={{ marginTop: 0 }}>Kartu memuat nama, NISN, username, kode anggota, masa berlaku, dan QR. Kelas, tanggal lahir, nama orang tua, dan kata sandi tidak dicetak. Kartu dibuka di tab baru, siap dicetak.</p>
        <div className="action-row">
          <Link href="/kartu?all=1" target="_blank" className="btn"><Icon name="cetak" size={18} /> Semua siswa</Link>
          {[...new Set(members.filter((m) => m.role === "member" && m.class_name).map((m) => m.class_name as string))].sort().map((k) => (
            <Link key={k} href={`/kartu?kelas=${encodeURIComponent(k)}`} target="_blank" className="btn secondary">Kelas {k}</Link>
          ))}
        </div>
      </div>
    </details>)}

    {isAdmin && (<details className="panel" id="panel-tambah" style={{ scrollMarginTop: 96 }}>
      <summary><span className="page-header-icon tone-primary"><Icon name="tambah" size={20} /></span>
        <span className="grow">Tambah anggota<span className="sub">Siswa, pustakawan, atau admin — satu per satu.</span></span></summary>
      <div className="panel-body">
        <form onSubmit={addMember} className="form-grid">
          <label>Nama lengkap <input name="full_name" required /></label>
          <label>Peran <select name="role" defaultValue="member">
            <option value="member">Siswa</option>
            <option value="librarian">Pustakawan</option>
            <option value="admin">Admin perpustakaan</option>
          </select></label>
          <label>Kelas <input name="class_name" placeholder="mis. 5A" /><span className="field-hint">Untuk siswa.</span></label>
          <label>NISN <input name="nisn" inputMode="numeric" placeholder="10 digit" /><span className="field-hint">Wajib untuk siswa. Siswa masuk memakai NISN ini.</span></label>
          <label>Kode anggota <input name="member_code" placeholder="Otomatis" /><span className="field-hint">Kosongkan agar dibuat otomatis.</span></label>
          <label>Username <input name="username" placeholder="mis. budi.santoso" autoComplete="off" /><span className="field-hint">Untuk pustakawan/admin.</span></label>
          <label>Kata sandi <input name="password" type="password" autoComplete="new-password" minLength={8} /><span className="field-hint">Untuk pustakawan/admin, minimal 8 karakter.</span></label>
          <p className="field-hint full" style={{ margin: 0 }}>Siswa tidak perlu username dan kata sandi: ia masuk dengan NISN dan kata sandi awal sekolah, lalu menggantinya sendiri. Untuk pustakawan/admin, isi username dan kata sandi agar akun login langsung dibuat.</p>
          <div className="full action-row"><button type="submit"><Icon name="plus" size={18} /> Tambah anggota</button></div>
        </form>
        {formMsg && <div className={`callout ${formMsg.startsWith("Gagal") ? "danger" : "success"}`} role="status"><Icon name={formMsg.startsWith("Gagal") ? "peringatan" : "cek"} size={20} /><p>{formMsg}</p></div>}
      </div>
    </details>)}

    {isAdmin && (<details className="panel" id="panel-impor" style={{ scrollMarginTop: 96 }}>
      <summary><span className="page-header-icon tone-secondary"><Icon name="impor" size={20} /></span>
        <span className="grow">Impor massal dari CSV<span className="sub">Buat banyak akun sekaligus, lengkap dengan username dan kata sandi.</span></span></summary>
      <div className="panel-body">
        <div className="steps">
          <div className="step">
            <h2>Pilih jenis anggota</h2>
            <fieldset className="segmented" style={{ maxWidth: 420 }}>
              <legend>Jenis impor</legend>
              <label><input type="radio" name="bulkRole" checked={bulkRole === "member"} onChange={() => setBulkRole("member")} /> Siswa</label>
              <label><input type="radio" name="bulkRole" checked={bulkRole === "librarian"} onChange={() => setBulkRole("librarian")} /> Guru (pustakawan)</label>
            </fieldset>
            <p className="field-hint">Kolom: <code>{bulkRole === "librarian" ? "nama_lengkap, nisn, tanggal_lahir, jenis_kelamin" : "nama_lengkap, kelas, nisn, tanggal_lahir, jenis_kelamin, nama_orang_tua"}</code> — tanggal ditulis TTTT-BB-HH.</p>
          </div>
          <div className="step">
            <h2>Unggah atau tempel daftar</h2>
            <label className="file-drop"><Icon name="impor" size={26} /> Pilih file CSV
              <span className="field-hint">atau tempel isinya di kotak bawah</span>
              <input type="file" accept=".csv,text/csv" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setBulkText(await f.text()); }} /></label>
            <textarea value={bulkText} onChange={(e) => setBulkText(e.target.value)} rows={5} style={{ marginTop: 10 }} aria-label="Tempel daftar CSV" placeholder={bulkRole === "librarian" ? "nama_lengkap,nisn,tanggal_lahir,jenis_kelamin" : "nama_lengkap,kelas,nisn,tanggal_lahir,jenis_kelamin,nama_orang_tua"} />
          </div>
          <div className="step">
            <h2>Periksa lalu impor</h2>
            {bulkParsed.length === 0 ? <p className="muted">Pratinjau muncul setelah daftar diisi.</p> : (<>
              <div className="summary-pills">
                <span className="status-badge info">{bulkParsed.length} {bulkRole === "librarian" ? "guru" : "siswa"}</span>
                {bulkRole === "member" && [...bulkPerClass.entries()].map(([k, v]) => <span key={k} className="badge">Kelas {k}: {v}</span>)}
              </div>
              {bulkDupes.length > 0 && <div className="callout warn"><Icon name="peringatan" size={20} /><p>Nama ganda di daftar: {[...new Set(bulkDupes)].join(", ")}. Baris yang sama dengan anggota yang sudah ada akan dilewati.</p></div>}
              <button type="button" onClick={runBulkImport} disabled={bulkBusy}>{bulkBusy ? "Mengimpor…" : `Impor ${bulkParsed.length} ${bulkRole === "librarian" ? "guru" : "siswa"}`}</button>
            </>)}
            <p className="field-hint">{bulkRole === "librarian"
              ? "Setiap guru mendapat kode anggota, username (nama.depan.nama.belakang), dan kata sandi acak. Kata sandi hanya tersedia di file hasil unduhan."
              : "NISN wajib diisi. Setiap siswa mendapat kode anggota dan langsung bisa masuk dengan NISN dan kata sandi awal sekolah."}</p>
          </div>
        </div>
        {bulkMsg && <div className={`callout ${bulkMsg.startsWith("Gagal") || bulkMsg.startsWith("Tidak") ? "danger" : "success"}`} role="status"><Icon name="info" size={20} /><p>{bulkMsg}</p></div>}
        {bulkResults && (<div style={{ marginTop: 12 }}>
          <div className="summary-pills"><span className="status-badge success">{bulkResults.filter((r) => r.ok).length} berhasil</span><span className="status-badge danger">{bulkResults.filter((r) => !r.ok).length} gagal</span></div>
          <div className="table-wrap"><table><thead><tr><th>Nama</th><th>Kelas</th><th>Peran</th><th>Kode</th><th>{bulkRole === "librarian" ? "Username" : "NISN"}</th><th>Status</th></tr></thead>
          <tbody>{bulkResults.map((r, i) => (<tr key={i}><td>{r.full_name}</td><td>{r.class_name || "—"}</td><td>{r.role === "member" ? "Siswa" : r.role === "admin" ? "Admin" : "Pustakawan"}</td><td>{r.member_code ?? "—"}</td><td>{r.role !== "member" ? (r.username ?? "—") : (r.nisn ?? "—")}</td><td>{r.ok ? <span className="status-badge success">Berhasil</span> : <span className="status-badge danger">Gagal: {r.error ?? ""}</span>}</td></tr>))}</tbody></table></div>
          {bulkResults.some((r) => r.ok && r.password) && <div className="callout warn"><Icon name="peringatan" size={20} /><p>File unduhan berisi kata sandi. Simpan secara pribadi dan jangan dibagikan di grup.</p></div>}
          <div className="action-row">
            {bulkResults.some((r) => r.ok && r.password) && <button type="button" onClick={downloadBulkCsv}><Icon name="unduh" size={18} /> Unduh daftar akun</button>}
            <button type="button" className="secondary" onClick={() => setBulkResults(null)}>Bersihkan hasil</button>
          </div>
        </div>)}
      </div>
    </details>)}
  </>);
}
