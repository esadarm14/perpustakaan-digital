import { NextResponse } from "next/server";
import { requireAuth, rejectDemoWrite } from "@/lib/server/auth";
import { logActivity } from "@/lib/server/activity";
import { createServerSupabase } from "@/lib/supabase/server";
import { DEMO_LOANS } from "@/lib/data";

export async function GET() {
  const { auth, response } = await requireAuth(["admin", "librarian", "member"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (auth.demo) return NextResponse.json({ loans: DEMO_LOANS, demo: true });
  const sb = createServerSupabase()!;
  // Anggota: RLS + filter server ini hanya mengembalikan loans miliknya sendiri.
  let q = sb.from("loans").select("*, books(title), profiles(full_name)").eq("school_id", auth.schoolId);
  if (auth.role === "member") q = q.eq("member_id", auth.profileId!);
  const { data, error } = await q; if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ loans: data });
}
export async function POST(req: Request) {
  const { auth, response } = await requireAuth(["admin", "librarian"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const demoErr = rejectDemoWrite(auth); if (demoErr) return demoErr;
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 }); }
  const { book_code, member_code, action } = (body ?? {}) as Record<string, unknown>;
  const sb = createServerSupabase()!;
  const { data: book } = await sb.from("books").select("id,available,title,author,code").eq("code", book_code).eq("school_id", auth.schoolId).single();
  const { data: member } = await sb.from("profiles").select("id,card_valid_until,full_name,member_code").eq("member_code", member_code).eq("school_id", auth.schoolId).single();
  if (!book || !member) return NextResponse.json({ error: "Buku atau anggota tidak ditemukan di sekolah ini." }, { status: 404 });
  if (action === "borrow") {
    if (book.available <= 0) return NextResponse.json({ error: "Tidak ada eksemplar tersedia." }, { status: 409 });
    // Penegakan masa berlaku kartu (migration 005): kartu yang sudah
    // lewat tanggalnya tidak bisa dipakai meminjam buku baru.
    // Perbandingan memakai tanggal hari ini zona Asia/Jakarta (WIB,
    // zona sekolah) — bukan UTC — agar tidak meleset satu hari di
    // sekitar tengah malam. null = tidak ada masa berlaku (non-siswa
    // atau anggota lama yang belum diisi) sehingga tidak ditolak.
    const nowWib = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
    const today = `${nowWib.getFullYear()}-${String(nowWib.getMonth() + 1).padStart(2, "0")}-${String(nowWib.getDate()).padStart(2, "0")}`;
    const validUntil = typeof member.card_valid_until === "string" ? member.card_valid_until.slice(0, 10) : null;
    if (validUntil && validUntil < today) {
      return NextResponse.json({ error: "Kartu anggota sudah kedaluwarsa." }, { status: 403 });
    }
    const due = new Date(Date.now() + 14 * 86400000).toISOString();
    const { data, error } = await sb.from("loans").insert({ school_id: auth.schoolId, book_id: book.id, member_id: member.id, borrowed_at: new Date().toISOString(), due_at: due, status: "dipinjam" }).select().single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await sb.from("books").update({ available: book.available - 1 }).eq("id", book.id);
    logActivity({
      schoolId: auth.schoolId, actorId: auth.profileId, actorName: auth.name, actorRole: auth.role,
      action: "loan.create", entity: "loans", entityId: data.id,
      details: `Mencatat peminjaman: "${book.title}" (${book.code}) oleh ${member.full_name} (${member.member_code})`,
    });
    return NextResponse.json({ loan: data }, { status: 201 });
  }
  const { data: open } = await sb.from("loans").select("id,due_at").eq("book_id", book.id).eq("member_id", member.id).eq("status", "dipinjam").single();
  if (!open) return NextResponse.json({ error: "Tidak ada pinjaman aktif untuk buku & anggota ini." }, { status: 404 });
  const late = new Date() > new Date(open.due_at);
  const { data, error } = await sb.from("loans").update({ returned_at: new Date().toISOString(), status: late ? "terlambat" : "dikembalikan" }).eq("id", open.id).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  await sb.from("books").update({ available: book.available + 1 }).eq("id", book.id);
  logActivity({
    schoolId: auth.schoolId, actorId: auth.profileId, actorName: auth.name, actorRole: auth.role,
    action: "loan.return", entity: "loans", entityId: data.id,
    details: `Mengembalikan buku: "${book.title}" (${book.code}) oleh ${member.full_name} (${member.member_code})${late ? " — terlambat" : ""}`,
  });
  return NextResponse.json({ loan: data });
}
