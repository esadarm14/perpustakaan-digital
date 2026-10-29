"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";

type ApiLoan = { id: string; due_at: string; status: string; book_title?: string; member_name?: string; books?: { title?: string } | null; profiles?: { full_name?: string } | null };

// Tabel sirkulasi memakai data nyata dari GET /api/loans. Form pinjam/
// kembali tetap memakai POST /api/loans yang sama (server hanya mengizinkan
// Admin/Pustakawan, memeriksa school_id, dan menolak bila stok habis).
export default function Sirkulasi() {
  const [msg, setMsg] = useState("");
  const [loans, setLoans] = useState<ApiLoan[]>([]);
  const [state, setState] = useState<"loading" | "login" | "ready" | "error">("loading");
  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/loans");
      if (res.status === 401) { setState("login"); return; }
      if (!res.ok) { setState("error"); return; }
      setLoans((await res.json()).loans ?? []);
      setState("ready");
    } catch { setState("error"); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/loans", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ book_code: fd.get("book"), member_code: fd.get("member"), action: fd.get("action") }) });
    const j = await res.json(); setMsg(res.ok ? "Tersimpan." : `Gagal: ${j.error ?? res.status}`);
    if (res.ok) load();
  };
  const active = loans.filter((l) => l.status !== "dikembalikan");
  return (<><h1>Sirkulasi — Pinjam &amp; Kembali</h1><ConfigBanner />
    {state === "login" && <div className="card"><p>Silakan <Link href="/login">masuk</Link> dulu untuk mengelola sirkulasi.</p></div>}
    {state !== "login" && (<>
    <div className="card"><form onSubmit={submit} style={{ display: "grid", gap: 12, maxWidth: 480 }}>
      <label>Kode buku (BK-xxxx) <input name="book" required placeholder="BK-0001" /></label>
      <label>Kode anggota (AG-xxxx) <input name="member" required placeholder="AG-0001" /></label>
      <label>Aksi <select name="action"><option value="borrow">Pinjam (jatuh tempo 14 hari)</option><option value="return">Kembalikan</option></select></label>
      <button type="submit">Simpan</button>{msg && <p>{msg}</p>}
    </form><p className="muted">Di server, POST /api/loans hanya mengizinkan admin &amp; pustakawan, memeriksa school_id yang sama, dan menolak bila stok tersedia = 0. Pengembalian terlambat dicatat sebagai “terlambat”.</p></div>
    <div className="card"><h2>Peminjaman aktif &amp; terlambat</h2>
      {state === "loading" && <p>Memuat peminjaman…</p>}
      {state === "error" && <p>Gagal memuat peminjaman. Coba muat ulang halaman.</p>}
      {state === "ready" && (active.length === 0
        ? <p>Belum ada peminjaman aktif. Peminjaman yang dicatat lewat form di atas akan muncul di sini.</p>
        : <table><thead><tr><th>Buku</th><th>Anggota</th><th>Jatuh tempo</th><th>Status</th></tr></thead>
          <tbody>{active.map((l) => <tr key={l.id}><td>{l.books?.title ?? l.book_title ?? "—"}</td><td>{l.profiles?.full_name ?? l.member_name ?? "—"}</td><td>{l.due_at}</td><td>{l.status}</td></tr>)}</tbody></table>)}
    </div>
    </>)}
  </>);
}
