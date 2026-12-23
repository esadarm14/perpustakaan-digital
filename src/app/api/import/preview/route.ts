import { NextResponse } from "next/server";
import { requireAuth, rejectDemoWrite } from "@/lib/server/auth";
import { logActivity } from "@/lib/server/activity";
import { createServerSupabase } from "@/lib/supabase/server";
import { previewImport } from "@/lib/import-utils";
import { DEMO_BOOKS } from "@/lib/data";

export async function POST(req: Request) {
  const { auth, response } = await requireAuth(["admin", "librarian"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 }); }
  const { rows } = (body ?? {}) as Record<string, unknown>;
  if (auth.demo) {
    const preview = previewImport((rows ?? []) as never[], DEMO_BOOKS);
    return NextResponse.json({ preview, summary: { baru: preview.filter((r) => r.status === "Baru").length, duplikat: preview.filter((r) => r.status === "Duplikat").length, tidakValid: preview.filter((r) => r.status === "Tidak valid").length }, demo: true, note: "Mode demo: tidak ada baris yang ditulis." });
  }
  const sb = (await createServerSupabase())!;
  const { data: existing } = await sb.from("books").select("isbn,title,author,code").eq("school_id", auth.schoolId);
  const preview = previewImport((rows ?? []) as never[], existing ?? []);
  const baru = preview.filter((r) => r.status === "Baru");
  if (baru.length) {
    // Kode BK-xxxx dari nomor terbesar yang ada (bukan jumlah baris):
    // kode yang dipakai ulang setelah hapus akan merusak label QR fisik.
    // Bila dua impor berjalan bersamaan, constraint unik melindungi —
    // impor kedua gagal 400 dan bisa diulang.
    const CODE_RE = /^BK-(\d{4})$/;
    let maxCode = 0;
    for (const b of existing ?? []) {
      const m = CODE_RE.exec(String((b as { code?: string }).code ?? ""));
      if (m) maxCode = Math.max(maxCode, parseInt(m[1], 10));
    }
    if (maxCode + baru.length > 9999) {
      return NextResponse.json({ error: "Kode BK-xxxx tidak cukup untuk semua baris baru." }, { status: 409 });
    }
    const { error } = await sb.from("books").insert(baru.map((r, i) => ({ school_id: auth.schoolId, code: `BK-${String(maxCode + 1 + i).padStart(4, "0")}`, title: r.title, author: r.author, isbn: r.isbn || null, category: r.category, shelf: r.shelf, copies: r.copies, available: r.copies, publisher: r.publisher || null, series: r.series || null })));
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }
  const duplikat = preview.filter((r) => r.status === "Duplikat").length;
  const tidakValid = preview.filter((r) => r.status === "Tidak valid").length;
  if (baru.length > 0) {
    logActivity({
      schoolId: auth.schoolId, actorId: auth.profileId, actorName: auth.name, actorRole: auth.role,
      action: "book.bulk_import", entity: "books", entityId: null,
      details: `Impor massal buku: ${baru.length} judul baru${duplikat > 0 ? `, ${duplikat} duplikat dilewati` : ""}${tidakValid > 0 ? `, ${tidakValid} baris tidak valid` : ""}`,
    });
  }
  return NextResponse.json({ preview, summary: { baru: baru.length, duplikat, tidakValid } });
}
