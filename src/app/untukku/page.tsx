"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import PageHeader from "@/components/PageHeader";
import BookCard from "@/components/BookCard";
import StatusBadge from "@/components/StatusBadge";
import Icon from "@/components/Icon";
import Illustration from "@/components/Illustration";
import { SkeletonCards } from "@/components/Skeleton";
import { formatTanggal, keteranganJatuhTempo, statusEfektif } from "@/lib/format";
import type { Recommendation } from "@/lib/recommendations";

type Me = { role: string; member_code: string | null; full_name: string; class_name: string; demo?: boolean };
type LoanRow = { id: string; book_title?: string; books?: { title?: string }; borrowed_at: string; due_at: string; returned_at?: string | null; status: string };

export default function Untukku() {
  const [me, setMe] = useState<Me | null>(null);
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [mine, setMine] = useState<LoanRow[]>([]);
  const [state, setState] = useState<"loading" | "login" | "unlinked" | "ready" | "error">("loading");

  useEffect(() => {
    (async () => {
      try {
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
      } catch { setState("error"); }
    })();
  }, []);

  const firstName = me?.full_name && !me.demo ? me.full_name.split(" ")[0] : "";
  const header = <PageHeader icon="untukku" eyebrow="Ruang bacaku" title={firstName ? `Untukmu, ${firstName}` : "Untukku"} tone="secondary"
    description="Rekomendasi bacaan dari riwayat pinjamanmu, dan daftar buku yang sedang kamu pinjam." />;
  if (state === "loading") return (<>{header}<ConfigBanner /><SkeletonCards count={4} /></>);
  if (state === "login") return (<>{header}<ConfigBanner /><div className="card empty-state"><Illustration name="masuk" className="empty-img" /><h2>Masuk untuk melihat rekomendasimu</h2><p className="muted">Rekomendasi dan riwayat pinjaman hanya untuk pemilik akun.</p><Link className="btn" href="/login">Masuk</Link></div></>);
  if (state === "unlinked") return (<>{header}<ConfigBanner /><div className="card empty-state"><h2>Tautkan akunmu dulu</h2><p className="muted">Akunmu belum terhubung ke data anggota sekolah.</p><Link className="btn" href="/klaim">Tautkan kode anggota</Link></div></>);
  if (state === "error" || !me) return (<>{header}<ConfigBanner /><div className="callout danger" role="alert"><Icon name="peringatan" size={20} /><p>Datamu belum dapat dimuat. Muat ulang halaman untuk mencoba lagi.</p></div></>);

  const active = mine.filter((l) => l.status !== "dikembalikan").map((l) => ({ ...l, status: statusEfektif(l) }));
  const history = mine.filter((l) => l.status === "dikembalikan");

  return (<>{header}<ConfigBanner />
    {me.role !== "member" && !me.demo && <div className="callout info"><Icon name="info" size={20} /><p>Kamu masuk sebagai pengelola. Rekomendasi di bawah dihitung dari riwayat akunmu sendiri.</p></div>}

    <section className="section" aria-labelledby="sedang-dipinjam" style={{ marginTop: 8 }}>
      <div className="section-head"><div><h2 id="sedang-dipinjam">Sedang kamu pinjam</h2></div></div>
      {active.length === 0 ? <div className="card empty-state"><p className="muted" style={{ margin: 0 }}>Tidak ada buku yang sedang kamu pinjam. Yuk, cari bacaan baru!</p></div> : (
        <ul className="loan-list">{active.map((l) => {
          const late = l.status === "terlambat";
          return (
            <li key={l.id} className={`loan-item${late ? " late" : ""}`}>
              <span className={`page-header-icon ${late ? "tone-danger" : "tone-primary"}`}><Icon name={late ? "peringatan" : "buku"} size={20} /></span>
              <div style={{ minWidth: 0 }}><p className="loan-title">{l.books?.title ?? l.book_title ?? "—"}</p><p className="loan-sub">Dipinjam {formatTanggal(l.borrowed_at)}</p></div>
              <div className="loan-side"><StatusBadge status={l.status} /><span className="loan-due">Kembalikan {formatTanggal(l.due_at)} · {keteranganJatuhTempo(l.due_at)}</span></div>
            </li>);
        })}</ul>
      )}
    </section>

    <section className="section" aria-labelledby="rekomendasi">
      <div className="section-head"><div><p className="eyebrow">Dipilih untukmu</p><h2 id="rekomendasi">Rekomendasi bacaan</h2></div><Link href="/katalog">Katalog <Icon name="panah-kanan" size={16} /></Link></div>
      {recs.length === 0
        ? <div className="card empty-state"><Illustration name="cari" className="empty-img" /><p className="muted">Belum ada rekomendasi. Pinjam satu buku dulu, atau jelajahi <Link href="/katalog">katalog</Link>.</p></div>
        : <div className="book-grid">{recs.map(({ book, reason }) => <BookCard key={book.id} book={book} reason={reason} />)}</div>}
      <p className="field-hint">Hanya buku yang tersedia dan belum pernah kamu pinjam.</p>
    </section>

    {history.length > 0 && (
      <details className="panel">
        <summary><span className="page-header-icon tone-success"><Icon name="jam" size={20} /></span>
          <span className="grow">Riwayat bacaan<span className="sub">{history.length} buku sudah kamu kembalikan</span></span></summary>
        <div className="panel-body"><div className="table-wrap"><table><thead><tr><th>Buku</th><th>Dipinjam</th><th>Dikembalikan</th></tr></thead>
          <tbody>{history.map((l) => <tr key={l.id}><td>{l.books?.title ?? l.book_title ?? "—"}</td><td>{formatTanggal(l.borrowed_at)}</td><td>{formatTanggal(l.returned_at)}</td></tr>)}</tbody></table></div></div>
      </details>
    )}
  </>);
}
