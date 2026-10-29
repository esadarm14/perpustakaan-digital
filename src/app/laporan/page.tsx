"use client";
import { useEffect, useState } from "react";
import ConfigBanner from "@/components/ConfigBanner";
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
      if (!res.ok) { setError("Gagal memuat laporan. Coba lagi atau pastikan Anda sudah masuk."); return; }
      setReport(await res.json());
      const [b, l] = await Promise.all([fetch("/api/books"), fetch("/api/loans")]);
      if (b.ok) setBooks((await b.json()).books ?? []);
      if (l.ok) setLoans((await l.json()).loans ?? []);
    })();
  }, []);

  if (forbidden) {
    return (<><h1>Laporan</h1><ConfigBanner />
      <div className="card"><h2>Laporan pengelola tidak tersedia untuk siswa</h2>
        <p>Statistik, tren, dan laporan ini hanya untuk Admin dan Pustakawan. Siswa dapat melihat riwayat dan rekomendasinya sendiri di halaman Untukku.</p></div>
    </>);
  }
  if (error) return (<><h1>Laporan</h1><ConfigBanner /><div className="card"><p>{error}</p></div></>);
  if (!report) return (<><h1>Laporan</h1><ConfigBanner /><div className="card"><p>Memuat laporan…</p></div></>);

  const exportCatalog = () => downloadFile("katalog.csv", toCsv([["kode", "judul", "penulis", "isbn", "kategori", "rak", "eksemplar", "tersedia"], ...books.map((b) => [b.code, b.title, b.author, b.isbn ?? "", b.category, b.shelf, b.copies, b.available])]));
  const exportHistory = () => downloadFile("riwayat.csv", toCsv([["buku", "anggota", "pinjam", "jatuh_tempo", "status"], ...loans.map((l) => [l.books?.title ?? l.book_title ?? "", l.profiles?.full_name ?? l.member_name ?? "", l.borrowed_at, l.due_at, l.status])]));
  const exportJson = () => downloadFile("perpustakaan.json", JSON.stringify({ books, loans }, null, 2), "application/json");

  return (<><h1>Laporan</h1><ConfigBanner />
    {report.demo && <div className="card"><p><strong>Mode demo:</strong> angka di bawah ini adalah data contoh, bukan data nyata sekolah, karena Supabase belum dikonfigurasi.</p></div>}
    <div className="card"><h2>Cadangan (ekspor client-side, tanpa secret)</h2><p><button type="button" onClick={exportCatalog}>Ekspor katalog (CSV)</button> <button type="button" className="secondary" onClick={exportHistory}>Ekspor riwayat (CSV)</button> <button type="button" className="secondary" onClick={exportJson}>Ekspor JSON</button></p></div>
    <div className="grid">
      <div className="card"><div className="stat">{report.totalLoans}</div><div>Total peminjaman</div></div>
      <div className="card"><div className="stat">{report.late}</div><div>Keterlambatan ({report.lateRate}%)</div></div>
      <div className="card"><div className="stat">{report.avgDaysLate}</div><div>Rata-rata hari terlambat</div></div>
      <div className="card"><div className="stat">{report.turnoverPerCopy}×</div><div>Perputaran per eksemplar</div></div>
      <div className="card"><div className="stat">{report.turnoverPerTitle}×</div><div>Perputaran per judul</div></div>
      <div className="card"><div className="stat">{report.mostActiveClass ?? "—"}</div><div>Kelas teraktif</div></div>
      <div className="card"><div className="stat">{report.totalBooks}</div><div>Judul · {report.totalCopies} eksemplar ({report.availableCopies} tersedia)</div></div>
      <div className="card"><div className="stat">{report.totalMembers}</div><div>Anggota terdaftar</div></div>
    </div>
    <div className="card"><h2>Tren 30 hari terakhir</h2>{report.trend.every((t) => t.borrowed === 0 && t.returned === 0) ? <p>Belum ada peminjaman dalam 30 hari terakhir.</p> :
      <table><thead><tr><th>Tanggal</th><th>Peminjaman</th><th>Pengembalian</th></tr></thead><tbody>{report.trend.map((t) => <tr key={t.date}><td>{formatTanggalPendek(t.date)}</td><td>{t.borrowed}</td><td>{t.returned}</td></tr>)}</tbody></table>}</div>
    <div className="card"><h2>Per kategori &amp; buku terpopuler</h2>
      <p>{report.byCategory.length ? report.byCategory.map(({ category, count }) => `${category}: ${count}`).join(" · ") : "Belum ada peminjaman per kategori."}</p>
      <p>{report.byClass.length ? `Kelas teraktif: ${report.byClass.map(({ class_name, count }) => `${class_name} (${count}×)`).join(" · ")}` : "Belum ada peminjaman per kelas."}</p>
      <p>{report.popularBooks.length ? report.popularBooks.map((b) => `${b.title} (${b.code}, ${b.count}×)`).join(" · ") : "Belum ada buku yang dipinjam."}</p></div>
  </>);
}
