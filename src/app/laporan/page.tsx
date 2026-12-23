"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import PageHeader from "@/components/PageHeader";
import Icon from "@/components/Icon";
import { SkeletonBlock } from "@/components/Skeleton";
import { downloadFile, toCsv } from "@/lib/data";

type Report = {
  demo?: boolean; totalLoans: number; late: number; lateRate: number; avgDaysLate: number;
  totalBooks: number; totalCopies: number; availableCopies: number; totalMembers: number;
  turnoverPerCopy: number; turnoverPerTitle: number;
  trend: { date: string; borrowed: number; returned: number }[];
  byCategory: { category: string; count: number }[];
  byClass: { class_name: string; count: number }[];
  popularBooks: { title: string; code: string; count: number }[];
  mostActiveClass: string | null;
};
type BookRow = { code: string; title: string; author: string; isbn?: string; category: string; shelf: string; copies: number; available: number };
type LoanRow = { book_title?: string; books?: { title?: string }; member_name?: string; profiles?: { full_name?: string }; borrowed_at: string; due_at: string; status: string };

// Format YYYY-MM-DD -> "12 Okt 2026" (nama bulan Indonesia pendek,
// tanpa bergantung pada locale perangkat).
const BULAN_PENDEK = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
function formatTanggalPendek(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const bulan = BULAN_PENDEK[parseInt(m[2], 10) - 1];
  if (!bulan) return iso;
  return `${parseInt(m[3], 10)} ${bulan} ${m[1]}`;
}

// Halaman pengelola: hanya Admin/Pustakawan. Server menolak Anggota
// (403 dari /api/reports), jadi siswa tidak pernah melihat angka ini.
// Angka yang tampil adalah data nyata sekolah itu, bukan data contoh;
// bila belum ada data, tampilkan 0 / pesan kosong, bukan angka contoh.
export default function Laporan() {
  const [report, setReport] = useState<Report | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState("");
  const [books, setBooks] = useState<BookRow[]>([]);
  const [loans, setLoans] = useState<LoanRow[]>([]);

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/reports");
      if (res.status === 403) { setForbidden(true); return; }
      if (!res.ok) { setError(res.status === 401 ? "Masuk dengan akun pengelola untuk melihat laporan." : "Laporan belum dapat dimuat. Muat ulang halaman untuk mencoba lagi."); return; }
      setReport(await res.json());
      const [b, l] = await Promise.all([fetch("/api/books"), fetch("/api/loans")]);
      if (b.ok) setBooks((await b.json()).books ?? []);
      if (l.ok) setLoans((await l.json()).loans ?? []);
    })();
  }, []);

  const header = <PageHeader icon="laporan" eyebrow="Pengelolaan" title="Laporan" tone="tertiary"
    description="Gambaran pemakaian perpustakaan: peminjaman, keterlambatan, buku dan kelas paling aktif." />;
  if (forbidden) {
    return (<>{header}<ConfigBanner />
      <div className="card empty-state"><span className="page-header-icon tone-secondary" style={{ margin: "0 auto" }}><Icon name="laporan" /></span><h2>Laporan khusus pengelola</h2>
        <p className="muted">Laporan ini hanya untuk admin dan pustakawan. Riwayat dan rekomendasimu ada di halaman Untukku.</p><Link className="btn" href="/untukku">Buka Untukku</Link></div>
    </>);
  }
  if (error) return (<>{header}<ConfigBanner /><div className="callout danger" role="alert"><Icon name="peringatan" size={20} /><p>{error}</p></div></>);
  if (!report) return (<>{header}<ConfigBanner /><SkeletonBlock lines={4} /></>);

  const exportCatalog = () => downloadFile("katalog.csv", toCsv([["kode", "judul", "penulis", "isbn", "kategori", "rak", "eksemplar", "tersedia"], ...books.map((b) => [b.code, b.title, b.author, b.isbn ?? "", b.category, b.shelf, b.copies, b.available])]));
  const exportHistory = () => downloadFile("riwayat-peminjaman.csv", toCsv([["buku", "anggota", "pinjam", "jatuh_tempo", "status"], ...loans.map((l) => [l.books?.title ?? l.book_title ?? "", l.profiles?.full_name ?? l.member_name ?? "", l.borrowed_at, l.due_at, l.status])]));
  const exportJson = () => downloadFile("cadangan-perpustakaan.json", JSON.stringify({ books, loans }, null, 2), "application/json");

  const trendEmpty = report.trend.every((t) => t.borrowed === 0 && t.returned === 0);
  const trendMax = Math.max(1, ...report.trend.map((t) => t.borrowed + t.returned));
  const catMax = Math.max(1, ...report.byCategory.map((c) => c.count));
  const classMax = Math.max(1, ...report.byClass.map((c) => c.count));
  const borrowed30 = report.trend.reduce((s, t) => s + t.borrowed, 0);

  return (<>{header}<ConfigBanner />
    <section className="stat-tiles" aria-label="Angka utama">
      <div className="stat-tile"><span className="page-header-icon tone-primary"><Icon name="sirkulasi" /></span>
        <span><span className="stat-tile-value">{report.totalLoans}</span><span className="stat-tile-label">Total peminjaman</span><span className="stat-tile-hint">{borrowed30} dalam 30 hari terakhir</span></span></div>
      <div className={`stat-tile${report.late > 0 ? " alert" : ""}`}><span className="page-header-icon tone-danger"><Icon name="peringatan" /></span>
        <span><span className="stat-tile-value">{report.lateRate}%</span><span className="stat-tile-label">Tingkat keterlambatan</span><span className="stat-tile-hint">{report.late} pinjaman · rata-rata {report.avgDaysLate} hari</span></span></div>
      <div className="stat-tile"><span className="page-header-icon tone-success"><Icon name="buku" /></span>
        <span><span className="stat-tile-value">{report.availableCopies}/{report.totalCopies}</span><span className="stat-tile-label">Eksemplar tersedia</span><span className="stat-tile-hint">dari {report.totalBooks} judul</span></span></div>
      <div className="stat-tile"><span className="page-header-icon tone-secondary"><Icon name="anggota" /></span>
        <span><span className="stat-tile-value">{report.totalMembers}</span><span className="stat-tile-label">Siswa terdaftar</span><span className="stat-tile-hint">Kelas teraktif: {report.mostActiveClass ?? "—"}</span></span></div>
      <div className="stat-tile"><span className="page-header-icon tone-tertiary"><Icon name="kilau" /></span>
        <span><span className="stat-tile-value">{report.turnoverPerTitle.toLocaleString("id-ID")}×</span><span className="stat-tile-label">Rata-rata dipinjam per judul</span><span className="stat-tile-hint">{report.turnoverPerCopy.toLocaleString("id-ID")}× per eksemplar</span></span></div>
    </section>

    <section className="card" aria-labelledby="tren">
      <div className="section-head"><div><h2 id="tren">Aktivitas 30 hari terakhir</h2><p className="muted">Jumlah peminjaman dan pengembalian per hari.</p></div></div>
      {trendEmpty ? <div className="empty-state"><p className="muted">Belum ada peminjaman atau pengembalian dalam 30 hari terakhir.</p></div> : (<>
        <div className="col-chart" role="img" aria-label={`Grafik 30 hari: ${borrowed30} peminjaman`}>
          {report.trend.map((t) => (
            <div className="col" key={t.date} title={`${formatTanggalPendek(t.date)}: ${t.borrowed} pinjam, ${t.returned} kembali`}>
              <span className="b" style={{ height: `${(t.borrowed / trendMax) * 100}%` }} />
              <span className="r" style={{ height: `${(t.returned / trendMax) * 100}%` }} />
            </div>
          ))}
        </div>
        <div className="col-axis"><span>{formatTanggalPendek(report.trend[0].date)}</span><span>{formatTanggalPendek(report.trend[report.trend.length - 1].date)}</span></div>
        <div className="legend"><span><i style={{ background: "var(--primary)" }} />Peminjaman</span><span><i style={{ background: "#ffa544" }} />Pengembalian</span></div>
      </>)}
    </section>

    <div className="report-grid">
      <section className="card" aria-labelledby="populer">
        <h2 id="populer" style={{ marginTop: 0 }}>Buku terpopuler</h2>
        {report.popularBooks.length === 0 ? <p className="muted">Belum ada buku yang dipinjam.</p> :
          <ol className="rank-list">{report.popularBooks.map((b) => (
            <li key={b.code}><span className="grow"><Link href={`/buku/${b.code}`}><strong>{b.title}</strong></Link><br /><span className="code-tag">{b.code}</span></span><span className="status-badge info">{b.count}× dipinjam</span></li>
          ))}</ol>}
      </section>
      <section className="card" aria-labelledby="per-kategori">
        <h2 id="per-kategori" style={{ marginTop: 0 }}>Peminjaman per kategori</h2>
        {report.byCategory.length === 0 ? <p className="muted">Belum ada data.</p> :
          <div className="bar-chart">{report.byCategory.map((c) => (
            <div className="bar-row" key={c.category}><span className="bar-label">{c.category}</span>
              <span className="bar-track"><span className="bar-fill" style={{ width: `${(c.count / catMax) * 100}%`, display: "block" }} /></span><span className="bar-value">{c.count}</span></div>
          ))}</div>}
        <h2 style={{ marginTop: 24 }}>Peminjaman per kelas</h2>
        {report.byClass.length === 0 ? <p className="muted">Belum ada data.</p> :
          <div className="bar-chart">{report.byClass.map((c) => (
            <div className="bar-row" key={c.class_name}><span className="bar-label">Kelas {c.class_name}</span>
              <span className="bar-track"><span className="bar-fill alt" style={{ width: `${(c.count / classMax) * 100}%`, display: "block" }} /></span><span className="bar-value">{c.count}</span></div>
          ))}</div>}
      </section>
    </div>

    <details className="panel">
      <summary><span className="page-header-icon tone-primary"><Icon name="unduh" size={20} /></span>
        <span className="grow">Unduh data &amp; cadangan<span className="sub">Simpan katalog dan riwayat peminjaman sebagai file.</span></span></summary>
      <div className="panel-body">
        <div className="action-row">
          <button type="button" onClick={exportCatalog}><Icon name="unduh" size={18} /> Katalog (CSV)</button>
          <button type="button" className="secondary" onClick={exportHistory}><Icon name="unduh" size={18} /> Riwayat peminjaman (CSV)</button>
          <button type="button" className="secondary" onClick={exportJson}><Icon name="unduh" size={18} /> Cadangan lengkap (JSON)</button>
        </div>
        <p className="field-hint">File CSV bisa dibuka di Excel atau Google Sheets. File dibuat langsung di perangkat ini.</p>
      </div>
    </details>
  </>);
}
