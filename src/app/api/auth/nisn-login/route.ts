import { NextResponse } from "next/server";
import { createHmac } from "node:crypto";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { logActivity } from "@/lib/server/activity";
import { clientIpFromHeaders } from "@/lib/server/activation-security.mjs";
import {
  DEFAULT_STUDENT_PASSWORD,
  isValidNisn,
  loginRateLimitFingerprint,
  normalizeNisn,
  studentLoginEmail,
} from "@/lib/server/nisn-login.mjs";

// Pesan yang sama untuk NISN tak dikenal dan kata sandi salah, agar
// respons tidak membocorkan NISN mana yang terdaftar.
const WRONG = "NISN atau kata sandi salah. Periksa lagi, atau minta guru mengatur ulang kata sandimu.";

// POST /api/auth/nisn-login — login siswa memakai NISN.
// - Admin cukup mengisi data siswa beserta NISN. Akun Supabase Auth dibuat
//   otomatis saat siswa pertama kali masuk dengan kata sandi awal sekolah.
// - Proses masuk dijalankan di server (cookie sesi dipasang lewat
//   @supabase/ssr), sehingga email internal akun tidak pernah dikirim ke
//   browser. Kata sandi hanya diteruskan ke Supabase Auth.
export async function POST(req: Request) {
  const adminSb = createAdminSupabase();
  const sb = await createServerSupabase();
  const pepper = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!adminSb || !sb || !pepper) {
    return NextResponse.json({ error: "Login siswa belum dikonfigurasi di server." }, { status: 503 });
  }

  // Batas percobaan per IP, memakai fungsi rate limit Postgres yang sudah
  // ada (migration 008). Bila fungsinya tidak tersedia, login tetap jalan.
  const fingerprint = loginRateLimitFingerprint(clientIpFromHeaders(req.headers), pepper, createHmac);
  const { data: rate, error: rateError } = await adminSb.rpc("consume_activation_attempt", {
    p_fingerprint: fingerprint, p_limit: 30, p_window_seconds: 900,
  });
  const limit = rate as { allowed?: boolean; retry_after_seconds?: number } | null;
  if (!rateError && limit && limit.allowed === false) {
    const retryAfter = Math.max(1, Number(limit.retry_after_seconds) || 900);
    return NextResponse.json(
      { error: "Terlalu banyak percobaan masuk. Tunggu beberapa menit lalu coba lagi." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
    );
  }

  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 }); }
  const b = (body ?? {}) as Record<string, unknown>;
  const nisn = normalizeNisn(b.nisn);
  const password = String(b.password ?? "");
  if (!isValidNisn(nisn)) return NextResponse.json({ error: "NISN hanya berisi angka. Periksa lagi." }, { status: 400 });
  if (!password) return NextResponse.json({ error: WRONG }, { status: 401 });

  const { data: matches, error: findError } = await adminSb
    .from("profiles")
    .select("id,school_id,full_name,member_code,user_id")
    .eq("nisn", nisn)
    .eq("role", "member")
    .limit(2);
  if (findError) return NextResponse.json({ error: "Layanan login bermasalah. Coba lagi nanti." }, { status: 500 });
  if (!matches || matches.length === 0) return NextResponse.json({ error: WRONG }, { status: 401 });
  if (matches.length > 1) {
    return NextResponse.json({ error: "NISN ini terdaftar lebih dari sekali. Minta admin sekolah memperbaiki data siswa." }, { status: 409 });
  }
  const member = matches[0];
  let userId = member.user_id as string | null;
  let firstLogin = false;

  // Siswa yang belum pernah masuk: buatkan akunnya, hanya bila ia memakai
  // kata sandi awal sekolah.
  if (!userId) {
    if (password !== DEFAULT_STUDENT_PASSWORD) return NextResponse.json({ error: WRONG }, { status: 401 });
    const email = studentLoginEmail(member.id);
    const { data: created, error: createError } = await adminSb.auth.admin.createUser({
      email,
      password: DEFAULT_STUDENT_PASSWORD,
      email_confirm: true,
      user_metadata: {
        full_name: member.full_name, school_id: member.school_id, member_code: member.member_code,
        must_change_password: true,
      },
    });
    if (createError || !created?.user) {
      return NextResponse.json({ error: "Akun belum dapat dibuat. Coba lagi atau hubungi admin sekolah." }, { status: 500 });
    }
    const { data: linked, error: linkError } = await adminSb
      .from("profiles")
      .update({ user_id: created.user.id })
      .eq("id", member.id)
      .is("user_id", null)
      .select("id");
    if (linkError || !linked || linked.length === 0) {
      // Kalah balapan dengan login lain yang sudah menautkan akun, atau
      // gagal menautkan: hapus akun yang baru dibuat agar tidak yatim.
      await adminSb.auth.admin.deleteUser(created.user.id);
      const { data: fresh } = await adminSb.from("profiles").select("user_id").eq("id", member.id).maybeSingle();
      userId = (fresh?.user_id as string | null) ?? null;
      if (!userId) return NextResponse.json({ error: "Akun belum dapat ditautkan. Coba lagi atau hubungi admin sekolah." }, { status: 500 });
    } else {
      userId = created.user.id;
      firstLogin = true;
    }
  }

  const { data: authUser, error: userError } = await adminSb.auth.admin.getUserById(userId);
  const email = authUser?.user?.email;
  if (userError || !email) return NextResponse.json({ error: WRONG }, { status: 401 });

  const { data: session, error: signInError } = await sb.auth.signInWithPassword({ email, password });
  if (signInError || !session?.user) return NextResponse.json({ error: WRONG }, { status: 401 });

  if (firstLogin) {
    logActivity({
      schoolId: member.school_id, actorId: member.id, actorName: member.full_name, actorRole: "member",
      action: "student.first_login", entity: "profiles", entityId: member.id,
      details: `Masuk pertama kali dengan NISN: ${member.full_name} (${member.member_code})`,
    });
  }
  const mustChange = password === DEFAULT_STUDENT_PASSWORD
    || session.user.user_metadata?.must_change_password === true;
  return NextResponse.json({ ok: true, must_change_password: mustChange });
}
