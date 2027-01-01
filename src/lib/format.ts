// Format tampilan yang ramah pengguna (Bahasa Indonesia), tanpa bergantung
// pada locale perangkat agar hasilnya sama di semua browser.
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** "2026-11-03" atau timestamp ISO -> "3 Nov 2026". Nilai kosong -> "—". */
export function formatTanggal(value?: string | null): string {
  if (!value) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return value;
  const bulan = BULAN[parseInt(m[2], 10) - 1];
  if (!bulan) return value;
  return `${parseInt(m[3], 10)} ${bulan} ${m[1]}`;
}

/** Selisih hari dari hari ini ke tanggal (negatif = sudah lewat). */
export function hariMenuju(value?: string | null, now = new Date()): number | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return null;
  const target = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86400000);
}

/** Keterangan singkat jatuh tempo: "3 hari lagi", "Hari ini", "Lewat 5 hari". */
export function keteranganJatuhTempo(value?: string | null): string {
  const d = hariMenuju(value);
  if (d === null) return "";
  if (d === 0) return "Jatuh tempo hari ini";
  if (d > 0) return `${d} hari lagi`;
  return `Lewat ${Math.abs(d)} hari`;
}

/** Status yang ditampilkan: pinjaman yang sudah lewat jatuh tempo dianggap
 *  terlambat walau status di database belum diperbarui. */
export function statusEfektif(l: { status: string; due_at?: string | null }): string {
  if (l.status === "dipinjam") {
    const d = hariMenuju(l.due_at);
    if (d !== null && d < 0) return "terlambat";
  }
  return l.status;
}

export type LoanStatus = "dipinjam" | "dikembalikan" | "terlambat" | string;
export const STATUS_LABEL: Record<string, string> = {
  dipinjam: "Dipinjam",
  dikembalikan: "Dikembalikan",
  terlambat: "Terlambat",
  tersedia: "Tersedia",
};

/** Inisial untuk avatar: "Budi Santoso" -> "BS", "Ani" -> "AN", kosong -> "?". */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
