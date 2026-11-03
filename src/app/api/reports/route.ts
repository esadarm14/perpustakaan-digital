import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/server/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { DEMO_BOOKS, DEMO_LOANS, DEMO_MEMBERS } from "@/lib/data";
import type { Book, Loan, Member } from "@/lib/types";

// Tren 30 hari terakhir dengan rincian per hari. Batas hari memakai zona
// Asia/Jakarta (WIB, UTC+7) agar konsisten dengan aturan masa berlaku
// kartu — tanpa bergantung pada locale perangkat.
const WIB_OFFSET_MS = 7 * 3600 * 1000;
function jakartaDayKey(ts: string | Date): string {
  const d = new Date(new Date(ts).getTime() + WIB_OFFSET_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}
function last30JakartaDays(now = new Date()) {
  const base = new Date(now.getTime() + WIB_OFFSET_MS);
  const out: string[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() - i));
    out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`);
  }
  return out;
}
function compute(books: Book[], loans: Loan[], members: Member[]) {
  const days = last30JakartaDays();
  const trend = days.map((date) => ({
    date,
    borrowed: loans.filter((l) => l.borrowed_at && jakartaDayKey(l.borrowed_at) === date).length,
    returned: loans.filter((l) => l.returned_at && jakartaDayKey(l.returned_at) === date).length,
  }));
  const bookById = new Map(books.map((b) => [b.id, b]));
  const memberById = new Map(members.map((m) => [m.id, m]));
  const byCategory = new Map<string, number>();
  const byClass = new Map<string, number>();
  const popular = new Map<string, { title: string; code: string; count: number }>();
  loans.forEach((l) => {
    const b = bookById.get(l.book_id);
    if (b) {
      byCategory.set(b.category, (byCategory.get(b.category) ?? 0) + 1);
      const p = popular.get(b.id) ?? { title: b.title, code: b.code, count: 0 };
      p.count += 1; popular.set(b.id, p);
    }
    const m = memberById.get(l.member_id);
    if (m?.class_name) byClass.set(m.class_name, (byClass.get(m.class_name) ?? 0) + 1);
  });
  const lateLoans = loans.filter((l) =>
    l.status === "terlambat" || (l.returned_at && l.due_at && new Date(l.returned_at) > new Date(l.due_at)),
  );
  const lateDays = lateLoans
    .filter((l) => l.returned_at && l.due_at)
    .map((l) => Math.max(0, Math.round((new Date(l.returned_at!).getTime() - new Date(l.due_at).getTime()) / 86400000)));
  const avgDaysLate = lateDays.length ? Math.round((lateDays.reduce((s, d) => s + d, 0) / lateDays.length) * 10) / 10 : 0;
  const totalCopies = books.reduce((s, b) => s + b.copies, 0);
  const totalLoans = loans.length;
  return {
    totalLoans,
    late: lateLoans.length,
    lateRate: totalLoans ? Math.round((lateLoans.length / totalLoans) * 1000) / 10 : 0,
    avgDaysLate,
    totalBooks: books.length,
    totalCopies,
    availableCopies: books.reduce((s, b) => s + b.available, 0),
    totalMembers: members.filter((m) => m.role === "member").length,
    turnoverPerCopy: totalCopies ? Math.round((totalLoans / totalCopies) * 100) / 100 : 0,
    turnoverPerTitle: books.length ? Math.round((totalLoans / books.length) * 100) / 100 : 0,
    trend,
    byCategory: [...byCategory.entries()].map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count),
    byClass: [...byClass.entries()].map(([class_name, count]) => ({ class_name, count })).sort((a, b) => b.count - a.count),
    popularBooks: [...popular.values()].sort((a, b) => b.count - a.count).slice(0, 10),
    mostActiveClass: [...byClass.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
  };
}

// GET: hanya Admin/Pustakawan (ditegakkan requireAuth). Anggota ditolak 403
// di server, jadi halaman Laporan tidak pernah menerima data pengelola
// untuk siswa — halaman cukup menampilkan pesan penolakan itu.
export async function GET() {
  const { auth, response } = await requireAuth(["admin", "librarian"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (auth.demo) return NextResponse.json({ ...compute(DEMO_BOOKS, DEMO_LOANS, DEMO_MEMBERS), demo: true });
  const sb = (await createServerSupabase())!;
  const [{ data: loans, error: loansErr }, { data: books, error: booksErr }, { data: members, error: membersErr }] = await Promise.all([
    sb.from("loans").select("id,book_id,member_id,borrowed_at,due_at,returned_at,status").eq("school_id", auth.schoolId),
    sb.from("books").select("id,code,title,category,copies,available").eq("school_id", auth.schoolId),
    sb.from("profiles").select("id,class_name,role").eq("school_id", auth.schoolId),
  ]);
  const err = loansErr || booksErr || membersErr;
  if (err) return NextResponse.json({ error: err.message }, { status: 500 });
  return NextResponse.json({ ...compute((books ?? []) as never, (loans ?? []) as never, (members ?? []) as never), demo: false });
}
