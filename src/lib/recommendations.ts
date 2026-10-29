import type { Book, Loan, Member } from "./types";

export interface Recommendation { book: Book; reason: string; score: number; }

/**
 * Logika rekomendasi (dipakai server & client dari data yang sama).
 * Aturan: hanya buku tersedia DAN belum pernah dipinjam anak itu.
 * Sinyal, berurutan: seri yang sama > penulis/kategori favorit >
 * populer di kelas yang sama > pilihan pustakawan.
 */
export function computeRecommendations(profile: Member, books: Book[], loans: Loan[], allMembers: Member[]): Recommendation[] {
  const myLoanBookIds = new Set(loans.filter((l) => l.member_id === profile.id).map((l) => l.book_id));
  const myBooks = books.filter((b) => myLoanBookIds.has(b.id));
  const favAuthors = new Map<string, number>(); const favCats = new Map<string, number>(); const mySeries = new Set(myBooks.map((b) => b.series).filter(Boolean) as string[]);
  myBooks.forEach((b) => { favAuthors.set(b.author, (favAuthors.get(b.author) ?? 0) + 1); favCats.set(b.category, (favCats.get(b.category) ?? 0) + 1); });
  const classmates = new Set(allMembers.filter((m) => m.class_name && m.class_name === profile.class_name).map((m) => m.id));
  const classCounts = new Map<string, number>();
  loans.filter((l) => classmates.has(l.member_id)).forEach((l) => classCounts.set(l.book_id, (classCounts.get(l.book_id) ?? 0) + 1));

  const out: Recommendation[] = [];
  for (const b of books) {
    if (b.available <= 0 || myLoanBookIds.has(b.id)) continue;
    let score = 0; const reasons: string[] = [];
    if (b.series && mySeries.has(b.series)) { score += 50; reasons.push(`Lanjutan seri “${b.series}” yang pernah kamu baca`); }
    if (favAuthors.get(b.author)) { score += 30; reasons.push(`Penulis favoritmu: ${b.author}`); }
    if (favCats.get(b.category)) { score += 20; reasons.push(`Kategori favoritmu: ${b.category}`); }
    if (classCounts.get(b.id)) { score += 15; reasons.push(`Populer di kelas ${profile.class_name}`); }
    if (b.librarian_pick) { score += 10; reasons.push("Pilihan pustakawan"); }
    if (score > 0) out.push({ book: b, reason: reasons.join(" · "), score });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 12);
}
