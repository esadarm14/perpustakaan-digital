"use client";
import ConfigBanner from "@/components/ConfigBanner";
import { DEMO_BOOKS, DEMO_LOANS, DEMO_MEMBERS, downloadFile, toCsv } from "@/lib/data";

export default function Laporan() {
  const months = Array.from({ length: 12 }, (_, i) => { const d = new Date(2026, 9 - i, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; }).reverse();
  const trend = months.map((m) => ({ month: m, count: DEMO_LOANS.filter((l) => l.borrowed_at.startsWith(m)).length }));
  const byCat = new Map<string, number>(); DEMO_LOANS.forEach((l) => { const b = DEMO_BOOKS.find((x) => x.id === l.book_id); if (b) byCat.set(b.category, (byCat.get(b.category) ?? 0) + 1); });
  const byClass = new Map<string, number>(); DEMO_LOANS.forEach((l) => { const m = DEMO_MEMBERS.find((x) => x.id === l.member_id); if (m?.class_name) byClass.set(m.class_name, (byClass.get(m.class_name) ?? 0) + 1); });
  const popular = new Map<string, number>(); DEMO_LOANS.forEach((l) => popular.set(l.book_title ?? "?", (popular.get(l.book_title ?? "?") ?? 0) + 1));
  const late = DEMO_LOANS.filter((l) => l.status === "terlambat").length;
  const totalCopies = DEMO_BOOKS.reduce((s, b) => s + b.copies, 0); const turnover = totalCopies ? (DEMO_LOANS.length / totalCopies).toFixed(2) : "0";
  const exportCatalog = () => downloadFile("katalog.csv", toCsv([["kode", "judul", "penulis", "isbn", "kategori", "rak", "eksemplar", "tersedia"], ...DEMO_BOOKS.map((b) => [b.code, b.title, b.author, b.isbn ?? "", b.category, b.shelf, b.copies, b.available])]));
  const exportHistory = () => downloadFile("riwayat.csv", toCsv([["buku", "anggota", "pinjam", "jatuh_tempo", "status"], ...DEMO_LOANS.map((l) => [l.book_title ?? "", l.member_name ?? "", l.borrowed_at, l.due_at, l.status])]));
  const exportJson = () => downloadFile("perpustakaan.json", JSON.stringify({ books: DEMO_BOOKS, loans: DEMO_LOANS }, null, 2), "application/json");
  return (<><h1>Laporan</h1><ConfigBanner />
    <div className="card"><h2>Cadangan (ekspor client-side, tanpa secret)</h2><p><button type="button" onClick={exportCatalog}>Ekspor katalog (CSV)</button> <button type="button" className="secondary" onClick={exportHistory}>Ekspor riwayat (CSV)</button> <button type="button" className="secondary" onClick={exportJson}>Ekspor JSON</button></p></div>
    <div className="grid">
      <div className="card"><div className="stat">{DEMO_LOANS.length}</div><div>Total peminjaman (contoh)</div></div>
      <div className="card"><div className="stat">{late}</div><div>Keterlambatan</div></div>
      <div className="card"><div className="stat">{turnover}×</div><div>Perputaran koleksi (pinjam ÷ eksemplar)</div></div>
      <div className="card"><div className="stat">{byClass.size ? [...byClass.entries()].sort((a, b) => b[1] - a[1])[0][0] : "—"}</div><div>Kelas teraktif</div></div>
    </div>
    <div className="card"><h2>Tren 12 bulan</h2><table><thead><tr><th>Bulan</th><th>Peminjaman</th></tr></thead><tbody>{trend.map((t) => <tr key={t.month}><td>{t.month}</td><td>{t.count}</td></tr>)}</tbody></table></div>
    <div className="card"><h2>Per kategori &amp; buku terpopuler</h2><p>{[...byCat.entries()].map(([k, v]) => `${k}: ${v}`).join(" · ") || "—"}</p><p>{[...popular.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} (${v}×)`).join(" · ")}</p></div>
  </>);
}
