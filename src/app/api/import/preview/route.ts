import { NextResponse } from "next/server";
import { requireAuth, rejectDemoWrite } from "@/lib/server/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { previewImport } from "@/lib/import-utils";
import { DEMO_BOOKS } from "@/lib/data";

export async function POST(req: Request) {
  const { auth, response } = await requireAuth(["admin", "librarian"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { rows } = await req.json();
  if (auth.demo) {
    const preview = previewImport(rows ?? [], DEMO_BOOKS);
    return NextResponse.json({ preview, summary: { baru: preview.filter((r) => r.status === "Baru").length, duplikat: preview.filter((r) => r.status === "Duplikat").length, tidakValid: preview.filter((r) => r.status === "Tidak valid").length }, demo: true, note: "Mode demo: tidak ada baris yang ditulis." });
  }
  const sb = createServerSupabase()!;
  const { data: existing } = await sb.from("books").select("isbn,title,author").eq("school_id", auth.schoolId);
  const preview = previewImport(rows ?? [], existing ?? []);
  const baru = preview.filter((r) => r.status === "Baru");
  if (baru.length) {
    // Kode BK-xxxx dibuat berurutan dari jumlah buku yang ada (disederhanakan untuk scaffold).
    const start = (existing?.length ?? 0) + 1;
    const { error } = await sb.from("books").insert(baru.map((r, i) => ({ school_id: auth.schoolId, code: `BK-${String(start + i).padStart(4, "0")}`, title: r.title, author: r.author, isbn: r.isbn || null, category: r.category, shelf: r.shelf, copies: r.copies, available: r.copies, publisher: r.publisher || null, series: r.series || null })));
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ preview, summary: { baru: baru.length, duplikat: preview.filter((r) => r.status === "Duplikat").length, tidakValid: preview.filter((r) => r.status === "Tidak valid").length } });
}
