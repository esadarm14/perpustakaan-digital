export interface ImportRow { title: string; author: string; isbn: string; category: string; shelf: string; copies: number; publisher: string; series: string; line: number; }
export type ImportStatus = "Baru" | "Duplikat" | "Tidak valid";
export interface PreviewRow extends ImportRow { status: ImportStatus; reason: string; }
const norm = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ");
const normIsbn = (s: string) => s.replace(/[^0-9Xx]/g, "");

// Parser CSV/TSV yang benar: mendukung field yang diapit tanda kutip
// ganda (termasuk koma di dalam judul seperti "Kamus Bergambar, Edisi
// Lengkap") dan kutip ganda yang di-escape (""). Parser naif sebelumnya
// memecah koma di dalam kutipan sehingga kolom bergeser.
function parseLine(line: string, delim: string): string[] {
  const cells: string[] = [];
  let cur = ""; let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else inQuotes = false;
      } else cur += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === delim) { cells.push(cur); cur = ""; }
    else cur += ch;
  }
  cells.push(cur);
  return cells.map((c) => c.trim());
}

function clampCopies(v: unknown): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.min(999, Math.floor(n)));
}

export function parseDelimited(text: string): ImportRow[] {
  const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n").filter((l) => l.trim());
  if (!lines.length) return [];
  const delim = lines[0].includes("\t") ? "\t" : ",";
  const header = parseLine(lines[0], delim).map((h) => norm(h));
  const idx = (names: string[]) => header.findIndex((h) => names.some((n) => h.includes(n)));
  const rows: ImportRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = parseLine(lines[i], delim);
    const get = (j: number) => (j >= 0 ? cells[j] ?? "" : "");
    rows.push({
      line: i + 1, title: get(idx(["judul", "title"])), author: get(idx(["penulis", "author"])),
      isbn: get(idx(["isbn"])), category: get(idx(["kategori", "category"])) || "Umum",
      shelf: get(idx(["rak", "shelf"])) || "-", copies: clampCopies(get(idx(["eksemplar", "copies", "jumlah"]))),
      publisher: get(idx(["penerbit", "publisher"])), series: get(idx(["seri", "series"])),
    });
  }
  return rows;
}
/** Kunci duplikat: ISBN bila ada, jika tidak judul+penulis. Duplikat tidak disimpan. */
export function previewImport(rows: ImportRow[], existing: { isbn?: string; title: string; author: string }[]): PreviewRow[] {
  const seen = new Set(existing.map((b) => (b.isbn ? `isbn:${normIsbn(b.isbn)}` : `ta:${norm(b.title)}|${norm(b.author)}`)));
  return rows.map((r) => {
    if (!r.title || !r.author) return { ...r, status: "Tidak valid", reason: "Judul atau penulis kosong" };
    const key = r.isbn ? `isbn:${normIsbn(r.isbn)}` : `ta:${norm(r.title)}|${norm(r.author)}`;
    if (seen.has(key)) return { ...r, status: "Duplikat", reason: "Sudah ada di katalog (ISBN atau judul+penulis sama)" };
    seen.add(key);
    return { ...r, status: "Baru", reason: "Siap diimpor" };
  });
}
