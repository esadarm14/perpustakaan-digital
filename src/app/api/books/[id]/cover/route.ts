import { NextResponse } from "next/server";
import { requireAuth, rejectDemoWrite } from "@/lib/server/auth";
import { logActivity } from "@/lib/server/activity";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import {
  COVER_BUCKET,
  MAX_COVER_BYTES,
  coverObjectPath,
  coverPathFromPublicUrl,
  detectImageType,
  isAllowedCoverSource,
} from "@/lib/server/book-cover.mjs";

const MIGRATION_HINT = "Fitur foto sampul belum aktif di database. Jalankan migration 010_book_covers.sql di SQL Editor Supabase, lalu coba lagi.";
function isMissingSetup(error: unknown): boolean {
  const e = error as { code?: string; message?: string; statusCode?: string | number } | null;
  return e?.code === "42703" || /bucket not found/i.test(String(e?.message ?? "")) || String(e?.statusCode ?? "") === "404";
}

type Ctx = { params: Promise<{ id: string }> };

async function loadBook(id: string) {
  const { auth, response } = await requireAuth(["admin", "librarian"]);
  if (response || !auth) return { error: response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const demoErr = rejectDemoWrite(auth); if (demoErr) return { error: demoErr };
  const sb = (await createServerSupabase())!;
  const adminSb = createAdminSupabase();
  if (!adminSb) return { error: NextResponse.json({ error: "Service-role Supabase belum dikonfigurasi di server." }, { status: 503 }) };
  const { data: book, error } = await sb.from("books").select("*").eq("id", id).eq("school_id", auth.schoolId).maybeSingle();
  if (error) return { error: NextResponse.json({ error: error.message }, { status: 500 }) };
  if (!book) return { error: NextResponse.json({ error: "Buku tidak ditemukan di sekolah ini." }, { status: 404 }) };
  if (!("cover_url" in book)) return { error: NextResponse.json({ error: MIGRATION_HINT }, { status: 503 }) };
  return { auth, sb, adminSb, book: book as { id: string; title: string; code: string; cover_url: string | null } };
}

// Ambil gambar dari katalog daring (hasil pindai ISBN). Pengalihan diikuti
// manual agar setiap host tujuan ikut diperiksa.
async function fetchRemoteCover(source: string): Promise<Uint8Array | string> {
  let url = source;
  for (let hop = 0; hop < 4; hop++) {
    if (!isAllowedCoverSource(url)) return "Alamat sampul tidak diizinkan.";
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(8000) }).catch(() => null);
    if (!res) return "Sampul dari katalog daring tidak dapat diunduh.";
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = new URL(res.headers.get("location")!, url).toString();
      continue;
    }
    if (!res.ok) return "Sampul dari katalog daring tidak tersedia.";
    const declared = Number(res.headers.get("content-length") ?? 0);
    if (declared > MAX_COVER_BYTES) return "Gambar sampul terlalu besar.";
    const bytes = new Uint8Array(await res.arrayBuffer());
    return bytes;
  }
  return "Terlalu banyak pengalihan saat mengunduh sampul.";
}

// POST /api/books/[id]/cover — admin/pustakawan mengganti foto sampul.
// Body: multipart dengan field "file" (foto dari galeri/kamera), atau JSON
// { source_url } untuk memakai sampul dari Open Library/Google Books.
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  const ctx = await loadBook(id);
  if ("error" in ctx) return ctx.error;
  const { auth, sb, adminSb, book } = ctx;

  let bytes: Uint8Array;
  let fromCatalog = false;
  const contentType = req.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const body = await req.json().catch(() => ({})) as { source_url?: unknown };
    const fetched = await fetchRemoteCover(String(body.source_url ?? ""));
    if (typeof fetched === "string") return NextResponse.json({ error: fetched }, { status: 400 });
    bytes = fetched; fromCatalog = true;
  } else {
    const form = await req.formData().catch(() => null);
    const file = form?.get("file");
    if (!file || typeof file === "string") return NextResponse.json({ error: "Pilih foto sampul terlebih dahulu." }, { status: 400 });
    if (file.size > MAX_COVER_BYTES) return NextResponse.json({ error: "Foto terlalu besar (maksimal 2 MB)." }, { status: 413 });
    bytes = new Uint8Array(await file.arrayBuffer());
  }
  if (bytes.length === 0 || bytes.length > MAX_COVER_BYTES) return NextResponse.json({ error: "Foto terlalu besar (maksimal 2 MB)." }, { status: 413 });
  const type = detectImageType(bytes);
  if (!type) return NextResponse.json({ error: "File harus berupa foto JPG, PNG, atau WebP." }, { status: 415 });

  const path = coverObjectPath(auth.schoolId, book.id, type);
  const { error: uploadError } = await adminSb.storage.from(COVER_BUCKET).upload(path, bytes, {
    contentType: type, cacheControl: "31536000", upsert: false,
  });
  if (uploadError) {
    if (isMissingSetup(uploadError)) return NextResponse.json({ error: MIGRATION_HINT }, { status: 503 });
    return NextResponse.json({ error: `Foto gagal diunggah: ${uploadError.message}` }, { status: 500 });
  }
  const { data: pub } = adminSb.storage.from(COVER_BUCKET).getPublicUrl(path);
  const { error: updateError } = await sb.from("books").update({ cover_url: pub.publicUrl }).eq("id", book.id).eq("school_id", auth.schoolId);
  if (updateError) {
    await adminSb.storage.from(COVER_BUCKET).remove([path]);
    if (isMissingSetup(updateError)) return NextResponse.json({ error: MIGRATION_HINT }, { status: 503 });
    return NextResponse.json({ error: `Foto gagal disimpan: ${updateError.message}` }, { status: 500 });
  }
  const oldPath = coverPathFromPublicUrl(book.cover_url, auth.schoolId);
  if (oldPath) void adminSb.storage.from(COVER_BUCKET).remove([oldPath]).then(() => undefined, () => undefined);

  logActivity({
    schoolId: auth.schoolId, actorId: auth.profileId, actorName: auth.name, actorRole: auth.role,
    action: "book.cover", entity: "books", entityId: book.id,
    details: `${book.cover_url ? "Mengganti" : "Menambah"} foto sampul "${book.title}" (${book.code})${fromCatalog ? " dari katalog daring" : ""}`,
  });
  return NextResponse.json({ cover_url: pub.publicUrl });
}

// DELETE /api/books/[id]/cover — kembali ke sampul otomatis.
export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const ctx = await loadBook(id);
  if ("error" in ctx) return ctx.error;
  const { auth, sb, adminSb, book } = ctx;
  if (!book.cover_url) return NextResponse.json({ cover_url: null });
  const { error } = await sb.from("books").update({ cover_url: null }).eq("id", book.id).eq("school_id", auth.schoolId);
  if (error) return NextResponse.json({ error: `Foto gagal dihapus: ${error.message}` }, { status: 500 });
  const oldPath = coverPathFromPublicUrl(book.cover_url, auth.schoolId);
  if (oldPath) await adminSb.storage.from(COVER_BUCKET).remove([oldPath]);
  logActivity({
    schoolId: auth.schoolId, actorId: auth.profileId, actorName: auth.name, actorRole: auth.role,
    action: "book.cover", entity: "books", entityId: book.id,
    details: `Menghapus foto sampul "${book.title}" (${book.code})`,
  });
  return NextResponse.json({ cover_url: null });
}
