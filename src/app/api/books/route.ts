import { NextResponse } from "next/server";
import { requireAuth, rejectDemoWrite } from "@/lib/server/auth";
import { logActivity } from "@/lib/server/activity";
import { getGuest, guestCatalog } from "@/lib/server/guest";
import { createServerSupabase } from "@/lib/supabase/server";
import { DEMO_BOOKS } from "@/lib/data";

// GET: katalog per sekolah. Anggota boleh baca katalog sekolahnya sendiri.
// Tamu (masuk dengan Google, tanpa profil) juga boleh membaca katalog.
export async function GET() {
  const { auth, response } = await requireAuth(["admin", "librarian", "member"]);
  if (response?.status === 401 && await getGuest()) {
    const books = await guestCatalog();
    return books ? NextResponse.json({ books, guest: true }) : NextResponse.json({ error: "Katalog belum dapat dimuat." }, { status: 503 });
  }
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (auth.demo) return NextResponse.json({ books: DEMO_BOOKS, demo: true });
  const sb = (await createServerSupabase())!; const { data, error } = await sb.from("books").select("*").eq("school_id", auth.schoolId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ books: data });
}
// POST: hanya admin & pustakawan. Daftar field dibatasi (whitelist)
// agar tidak bisa menyuntikkan kode BK-xxxx, stok tersedia palsu,
// atau kolom lain — kode dibuat server, available selalu = copies.
// ISBN dinormalisasi; bila diisi harus 10/13 digit setelah normalisasi.
const CODE_RE = /^BK-(\d{4})$/;
function cleanStr(v: unknown): string { return String(v ?? "").trim(); }
export async function POST(req: Request) {
  const { auth, response } = await requireAuth(["admin", "librarian"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const demoErr = rejectDemoWrite(auth); if (demoErr) return demoErr;
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 }); }
  const b = (body ?? {}) as Record<string, unknown>;
  const sb = (await createServerSupabase())!;
  const title = cleanStr(b.title);
  const author = cleanStr(b.author);
  if (!title) return NextResponse.json({ error: "Judul wajib diisi." }, { status: 400 });
  if (!author) return NextResponse.json({ error: "Penulis wajib diisi." }, { status: 400 });
  const copiesRaw = Number(b.copies ?? 1);
  const copies = Number.isFinite(copiesRaw) ? Math.max(1, Math.min(999, Math.floor(copiesRaw))) : 1;
  const isbn = cleanStr(b.isbn).replace(/[^0-9Xx]/g, "");
  if (isbn && ![10, 13].includes(isbn.length)) {
    return NextResponse.json({ error: "Format ISBN tidak valid (harus 10 atau 13 digit)." }, { status: 400 });
  }
  const category = cleanStr(b.category) || "Umum";
  const shelf = cleanStr(b.shelf) || "-";
  const publisher = cleanStr(b.publisher) || null;
  const series = cleanStr(b.series) || null;
  // Kode BK-xxxx selalu dibuat server dari nomor terbesar yang ada
  // (bukan dari jumlah baris) agar tidak dipakai ulang setelah hapus —
  // kode yang dipakai ulang akan merusak label QR fisik yang ditempel.
  const { data: codes, error: codeErr } = await sb.from("books").select("code").eq("school_id", auth.schoolId);
  if (codeErr) return NextResponse.json({ error: codeErr.message }, { status: 500 });
  let maxCode = 0;
  for (const r of codes ?? []) {
    const m = CODE_RE.exec(String((r as { code?: string }).code ?? ""));
    if (m) maxCode = Math.max(maxCode, parseInt(m[1], 10));
  }
  if (maxCode >= 9999) return NextResponse.json({ error: "Tidak ada kode BK-xxxx kosong yang tersisa di sekolah ini." }, { status: 409 });
  const code = `BK-${String(maxCode + 1).padStart(4, "0")}`;
  const { data, error } = await sb.from("books").insert({
    school_id: auth.schoolId, code, title, author, isbn: isbn || null,
    category, shelf, copies, available: copies, publisher, series,
  }).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  logActivity({
    schoolId: auth.schoolId, actorId: auth.profileId, actorName: auth.name, actorRole: auth.role,
    action: "book.create", entity: "books", entityId: data.id,
    details: `Menambah buku: "${title}" oleh ${author} (${code}, ${copies} eksemplar)`,
  });
  return NextResponse.json({ book: data }, { status: 201 });
}
export async function DELETE(req: Request) {
  const { auth, response } = await requireAuth(["admin"]); // pustakawan DITOLAK di server
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const demoErr = rejectDemoWrite(auth); if (demoErr) return demoErr;
  const id = new URL(req.url).searchParams.get("id"); const sb = (await createServerSupabase())!;
  // Ambil judul dulu agar log penghapusan tetap informatif.
  const { data: doomed } = await sb.from("books").select("id,title,author,code").eq("id", id).eq("school_id", auth.schoolId).single();
  const { error } = await sb.from("books").delete().eq("id", id).eq("school_id", auth.schoolId);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  if (doomed) {
    logActivity({
      schoolId: auth.schoolId, actorId: auth.profileId, actorName: auth.name, actorRole: auth.role,
      action: "book.delete", entity: "books", entityId: doomed.id,
      details: `Menghapus buku: "${doomed.title}" oleh ${doomed.author} (${doomed.code})`,
    });
  }
  return NextResponse.json({ ok: true });
}
