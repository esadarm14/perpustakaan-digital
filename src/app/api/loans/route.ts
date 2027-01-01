import { NextResponse } from "next/server";
import { requireAuth, rejectDemoWrite } from "@/lib/server/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { DEMO_LOANS } from "@/lib/data";
import { MEMBER_CODE_RE, mayBorrow } from "@/lib/member-code";

export async function GET() {
  const { auth, response } = await requireAuth(["admin", "librarian", "member"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (auth.demo) return NextResponse.json({ loans: DEMO_LOANS, demo: true });
  const sb = (await createServerSupabase())!;
  let query = sb.from("loans").select("*, books(title), profiles(full_name)").eq("school_id", auth.schoolId);
  if (auth.role === "member") query = query.eq("member_id", auth.profileId!);
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: "Riwayat peminjaman tidak dapat dimuat." }, { status: 500 });
  return NextResponse.json({ loans: data });
}

export async function POST(req: Request) {
  const { auth, response } = await requireAuth(["admin", "librarian"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const demoErr = rejectDemoWrite(auth);
  if (demoErr) return demoErr;
  if (!auth.profileId) return NextResponse.json({ error: "Profil staf tidak ditemukan." }, { status: 403 });

  let body: unknown;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 }); }
  const payload = (body ?? {}) as Record<string, unknown>;
  const bookCode = String(payload.book_code ?? "").trim().toUpperCase();
  const memberCode = String(payload.member_code ?? "").trim().toUpperCase();
  const action = payload.action;
  if (action !== "borrow" && action !== "return") {
    return NextResponse.json({ error: "Aksi harus berupa borrow atau return." }, { status: 400 });
  }
  if (!/^BK-\d{4}$/.test(bookCode) || !MEMBER_CODE_RE.test(memberCode)) {
    return NextResponse.json({ error: "Kode buku atau anggota tidak valid." }, { status: 400 });
  }

  const sb = (await createServerSupabase())!;
  const [bookResult, memberResult] = await Promise.all([
    sb.from("books").select("id,title,code").eq("code", bookCode).eq("school_id", auth.schoolId).maybeSingle(),
    sb.from("profiles").select("id,member_code,full_name,role,nisn").eq("member_code", memberCode).eq("school_id", auth.schoolId).maybeSingle(),
  ]);
  if (bookResult.error || memberResult.error) {
    return NextResponse.json({ error: "Data buku atau anggota tidak dapat diperiksa." }, { status: 500 });
  }
  const book = bookResult.data;
  const member = memberResult.data;
  if (!book || !member) return NextResponse.json({ error: "Buku atau anggota tidak ditemukan di sekolah ini." }, { status: 404 });

  // Pengembalian tetap boleh, supaya buku yang terlanjur dipinjam bisa kembali.
  if (action === "borrow" && !mayBorrow(member)) {
    return NextResponse.json({ error: "Peminjaman hanya untuk siswa yang punya NISN. Lengkapi NISN anggota ini di halaman Anggota dulu." }, { status: 403 });
  }

  const adminSb = createAdminSupabase();
  if (!adminSb) return NextResponse.json({ error: "Layanan transaksi belum dikonfigurasi di server." }, { status: 503 });
  const { data, error } = await adminSb.rpc("process_loan_transaction", {
    p_school_id: auth.schoolId,
    p_book_id: book.id,
    p_member_id: member.id,
    p_action: action,
    p_actor_id: auth.profileId,
    p_today: null,
  });
  if (error) return NextResponse.json({ error: "Transaksi sirkulasi belum dapat diselesaikan. Coba lagi." }, { status: 503 });

  const result = data as { ok?: boolean; code?: string; loan?: unknown } | null;
  if (!result?.ok) {
    const code = result?.code;
    const status = code === "not_found" ? 404
      : code === "card_expired" || code === "not_authorized" ? 403
      : code === "invalid_action" ? 400
      : code === "no_copies" || code === "already_borrowed" || code === "no_open_loan" ? 409
      : 500;
    const messages: Record<string, string> = {
      not_found: "Buku atau anggota tidak ditemukan di sekolah ini.",
      card_expired: "Kartu anggota sudah kedaluwarsa.",
      not_authorized: "Aksi ini hanya dapat dilakukan staf perpustakaan.",
      invalid_action: "Aksi sirkulasi tidak valid.",
      no_copies: "Tidak ada eksemplar tersedia.",
      already_borrowed: "Anggota ini sudah memiliki pinjaman aktif untuk buku tersebut.",
      no_open_loan: "Tidak ada pinjaman aktif untuk buku dan anggota tersebut.",
    };
    return NextResponse.json({ error: messages[code ?? ""] ?? "Transaksi tidak dapat diselesaikan." }, { status });
  }

  return NextResponse.json({ loan: result.loan }, { status: action === "borrow" ? 201 : 200 });
}
