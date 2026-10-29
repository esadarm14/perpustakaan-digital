"use client";
import { useState } from "react";
import ConfigBanner from "@/components/ConfigBanner";
import { DEMO_LOANS } from "@/lib/data";
export default function Sirkulasi() {
  const [msg, setMsg] = useState("");
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/loans", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ book_code: fd.get("book"), member_code: fd.get("member"), action: fd.get("action") }) });
    const j = await res.json(); setMsg(res.ok ? "Tersimpan (mode demo: tidak menulis ke database)." : `Gagal: ${j.error ?? res.status}`);
  };
  return (<><h1>Sirkulasi — Pinjam &amp; Kembali</h1><ConfigBanner />
    <div className="card"><form onSubmit={submit} style={{ display: "grid", gap: 12, maxWidth: 480 }}>
      <label>Kode buku (BK-xxxx) <input name="book" required placeholder="BK-0001" /></label>
      <label>Kode anggota (AG-xxxx) <input name="member" required placeholder="AG-0001" /></label>
      <label>Aksi <select name="action"><option value="borrow">Pinjam (jatuh tempo 14 hari)</option><option value="return">Kembalikan</option></select></label>
      <button type="submit">Simpan</button>{msg && <p>{msg}</p>}
    </form><p className="muted">Di server, POST /api/loans hanya mengizinkan admin &amp; pustakawan, memeriksa school_id yang sama, dan menolak bila stok tersedia = 0. Pengembalian terlambat dicatat sebagai “terlambat”.</p></div>
    <div className="card"><h2>Peminjaman aktif &amp; terlambat</h2><table><thead><tr><th>Buku</th><th>Anggota</th><th>Jatuh tempo</th><th>Status</th></tr></thead>
    <tbody>{DEMO_LOANS.filter((l) => l.status !== "dikembalikan").map((l) => <tr key={l.id}><td>{l.book_title}</td><td>{l.member_name}</td><td>{l.due_at}</td><td>{l.status}</td></tr>)}</tbody></table></div>
  </>);
}
