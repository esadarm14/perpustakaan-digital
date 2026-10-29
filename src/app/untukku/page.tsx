"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import SafeImage from "@/components/SafeImage";
import BookCover from "@/components/BookCover";
import type { Recommendation } from "@/lib/recommendations";

type Me = { role: string; member_code: string | null; full_name: string; class_name: string; demo?: boolean };
type LoanRow = { id: string; book_title?: string; books?: { title?: string }; borrowed_at: string; due_at: string; returned_at?: string | null; status: string };

// Halaman siswa: rekomendasi dan riwayat diambil dari API nyata.
// /api/recommendations menghitung dari profil/buku/pinjaman sekolah itu
// (hanya buku tersedia yang belum pernah dipinjam siswa itu), dan
// /api/loans untuk Anggota sudah difilter server hanya ke loans miliknya
// sendiri. Tidak ada lagi anggota contoh DEMO_MEMBERS[0] di sini.
export default function Untukku() {
  const [me, setMe] = useState<Me | null>(null);
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [mine, setMine] = useState<LoanRow[]>([]);
  const [state, setState] = useState<"loading" | "login" | "unlinked" | "ready" | "error">("loading");

  useEffect(() => {
    (async () => {
      const meRes = await fetch("/api/me");
      if (meRes.status === 401) { setState("login"); return; }
      if (!meRes.ok) { setState("error"); return; }
      const meJson = await meRes.json();
      if (!meJson.member_code && !meJson.demo) { setState("unlinked"); return; }
      setMe(meJson);
      const [r, l] = await Promise.all([fetch("/api/recommendations"), fetch("/api/loans")]);
      if (r.ok) setRecs((await r.json()).recommendations ?? []);
      if (l.ok) setMine((await l.json()).loans ?? []);
      setState("ready");
    })();
  }, []);

  if (state === "loading") return (<><h1>Untukku</h1><ConfigBanner /><div className="card"><p>Memuat…</p></div></>);
  if (state === "login") return (<><h1>Untukku</h1><ConfigBanner /><div className="card"><p>Silakan <Link href="/login">masuk</Link> dulu untuk melihat rekomendasi dan riwayat peminjaman Anda.</p></div></>);
  if (state === "unlinked") return (<><h1>Untukku</h1><ConfigBanner /><div className="card"><p>Profil Anda belum ditautkan. <Link href="/klaim">Klaim kode anggota AG-xxxx</Link> dulu.</p></div></>);
  if (state === "error" || !me) return (<><h1>Untukku</h1><ConfigBanner /><div className="card"><p>Gagal memuat data Anda. Coba lagi.</p></div></>);

  return (<><h1>Untukku</h1><ConfigBanner />
    <div className="scene-3d"><SafeImage src="/images/sudut-baca.webp" alt="Sudut baca yang nyaman dengan kursi dan lampu baca di dekat rak buku" width={1200} height={500} className="banner-img" /></div>
    <p className="muted">Masuk sebagai {me.full_name}{me.member_code ? ` (${me.member_code}${me.class_name ? `, kelas ${me.class_name}` : ""})` : ""}.</p>
    {me.role !== "member" && !me.demo && <p className="muted">Anda masuk sebagai pengelola; rekomendasi di bawah dihitung dari profil Anda sendiri. Siswa melihat rekomendasi dari riwayat pinjamannya masing-masing.</p>}
    <div className="card"><h2>Rekomendasi untukmu</h2>
      {recs.length === 0 ? <p>Belum ada rekomendasi — pinjam satu buku dulu, atau lihat <Link href="/katalog">Katalog</Link>.</p> :
      <div className="grid">{recs.map(({ book, reason }) => <article className="card" key={book.id}><BookCover title={book.title} /><h3><Link href={`/buku/${book.code}`}>{book.title}</Link></h3><p className="muted">{book.author} · {book.code}</p><p>{reason}</p></article>)}</div>}
      <p className="muted">Hanya buku tersedia &amp; belum pernah kamu pinjam yang ditampilkan.</p></div>
    <div className="card"><h2>Riwayatku</h2>{mine.length === 0 ? <p>Belum ada peminjaman.</p> :
      <table><thead><tr><th>Buku</th><th>Pinjam</th><th>Jatuh tempo</th><th>Status</th></tr></thead><tbody>{mine.map((l) => <tr key={l.id}><td>{l.books?.title ?? l.book_title ?? "—"}</td><td>{l.borrowed_at}</td><td>{l.due_at}</td><td>{l.status}</td></tr>)}</tbody></table>}</div>
  </>);
}
