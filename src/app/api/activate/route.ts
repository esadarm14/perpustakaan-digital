import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { logActivity } from "@/lib/server/activity";
import { deriveUsernameBase, syntheticEmail, namesMatch, isValidUsername } from "@/lib/username";
import {
  clientIpFromHeaders,
  hashActivationToken,
  isActivationToken,
  rateLimitFingerprint,
  safeUsernameBase,
} from "@/lib/server/activation-security.mjs";

const GENERIC_ACTIVATION_ERROR = "Undangan tidak valid, kedaluwarsa, sudah digunakan, atau data tidak cocok. Minta administrator sekolah memeriksa undangan Anda.";

// POST /api/activate — hanya untuk siswa yang membawa undangan privat.
// Batas percobaan disimpan di Postgres sehingga tetap berlaku di seluruh
// instance serverless. Password hanya dikirim ke Supabase Auth.
export async function POST(req: Request) {
  const adminSb = createAdminSupabase();
  if (!adminSb) return NextResponse.json({ error: "Layanan aktivasi belum dikonfigurasi di server." }, { status: 503 });

  const pepper = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!pepper) return NextResponse.json({ error: "Layanan aktivasi belum dikonfigurasi di server." }, { status: 503 });
  const ip = clientIpFromHeaders(req.headers);
  const fingerprint = rateLimitFingerprint(ip, pepper);
  const { data: rate, error: rateError } = await adminSb.rpc("consume_activation_attempt", {
    p_fingerprint: fingerprint,
    p_limit: 20,
    p_window_seconds: 900,
  });
  if (rateError) {
    return NextResponse.json({ error: "Perlindungan percobaan aktivasi belum tersedia. Coba lagi nanti." }, { status: 503 });
  }
  const limit = rate as { allowed?: boolean; retry_after_seconds?: number } | null;
  if (!limit?.allowed) {
    const retryAfter = Math.max(1, Number(limit?.retry_after_seconds) || 900);
    return NextResponse.json(
      { error: "Terlalu banyak percobaan aktivasi. Tunggu beberapa menit sebelum mencoba lagi." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
    );
  }

  let body: unknown;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 }); }
  const b = (body ?? {}) as Record<string, unknown>;
  const token = String(b.invitation_token ?? "").trim();
  const fullName = String(b.full_name ?? "").trim();
  const nisn = String(b.nisn ?? "").trim();
  const password = String(b.password ?? "");
  if (!isActivationToken(token) || !fullName || !nisn || password.length < 8) {
    return NextResponse.json({ error: GENERIC_ACTIVATION_ERROR }, { status: 400 });
  }

  const tokenHash = hashActivationToken(token);
  const { data: invite, error: inviteError } = await adminSb
    .from("activation_invites")
    .select("profile_id,school_id,expires_at,consumed_at")
    .eq("token_hash", tokenHash)
    .gt("expires_at", new Date().toISOString())
    .is("consumed_at", null)
    .maybeSingle();
  if (inviteError || !invite) return NextResponse.json({ error: GENERIC_ACTIVATION_ERROR }, { status: 400 });

  const { data: member, error: memberError } = await adminSb
    .from("profiles")
    .select("id,school_id,full_name,nisn,member_code,role,user_id")
    .eq("id", invite.profile_id)
    .eq("school_id", invite.school_id)
    .maybeSingle();
  if (memberError || !member || member.role !== "member" || member.user_id
      || String(member.nisn ?? "").trim() !== nisn
      || !namesMatch(fullName, String(member.full_name ?? ""))) {
    return NextResponse.json({ error: GENERIC_ACTIVATION_ERROR }, { status: 400 });
  }

  // Sufiks acak menghindari benturan username saat aktivasi serentak.
  // Database tetap menegakkan keunikan di bawah lock per sekolah.
  const base = safeUsernameBase(deriveUsernameBase(fullName));
  const suffix = randomUUID().replace(/-/g, "").slice(0, 8);
  const username = `${base.slice(0, 21)}.${suffix}`.slice(0, 30);
  if (!isValidUsername(username)) return NextResponse.json({ error: "Username tidak dapat dibuat. Hubungi administrator sekolah." }, { status: 500 });

  const { data: authResult, error: authError } = await adminSb.auth.admin.createUser({
    email: syntheticEmail(username),
    password,
    email_confirm: true,
    user_metadata: { full_name: member.full_name, school_id: member.school_id, member_code: member.member_code },
  });
  if (authError || !authResult?.user) {
    return NextResponse.json({ error: "Akun tidak dapat dibuat. Coba lagi atau hubungi administrator sekolah." }, { status: 400 });
  }

  const { data: redemption, error: redemptionError } = await adminSb.rpc("consume_activation_invite", {
    p_token_hash: tokenHash,
    p_user_id: authResult.user.id,
    p_nisn: nisn,
    p_username_base: username,
  });
  const result = redemption as { ok?: boolean; code?: string; profile_id?: string; school_id?: string; full_name?: string; member_code?: string; username?: string } | null;
  if (redemptionError || !result?.ok || !result.profile_id || !result.username) {
    // Auth dan Postgres tidak berbagi transaction boundary; kompensasikan
    // pembuatan user jika token kalah balapan atau transaksi database gagal.
    await adminSb.auth.admin.deleteUser(authResult.user.id);
    if (result?.code === "username_conflict") {
      return NextResponse.json({ error: "Username baru saja bentrok. Silakan kirim ulang aktivasi dengan undangan yang sama." }, { status: 409 });
    }
    if (redemptionError) {
      return NextResponse.json({ error: "Aktivasi belum dapat diselesaikan. Coba lagi atau hubungi administrator." }, { status: 503 });
    }
    return NextResponse.json({ error: GENERIC_ACTIVATION_ERROR }, { status: 400 });
  }

  // Hanya bila fungsi DB perlu menambahkan akhiran karena benturan tak
  // terduga, selaraskan email sintetis Auth dengan username hasil transaksi.
  if (result.username !== username) {
    const { error: emailError } = await adminSb.auth.admin.updateUserById(authResult.user.id, {
      email: syntheticEmail(result.username), email_confirm: true,
    });
    if (emailError) {
      return NextResponse.json({ error: "Akun telah ditautkan, tetapi login belum siap. Hubungi administrator sekolah." }, { status: 500 });
    }
  }

  logActivity({
    schoolId: result.school_id ?? member.school_id,
    actorId: result.profile_id,
    actorName: result.full_name ?? member.full_name,
    actorRole: "member",
    action: "student.activate",
    entity: "profiles",
    entityId: result.profile_id,
    details: `Aktivasi akun dengan undangan: ${result.full_name ?? member.full_name} (${result.username}, ${result.member_code ?? member.member_code})`,
  });
  return NextResponse.json({
    ok: true,
    full_name: result.full_name ?? member.full_name,
    username: result.username,
    member_code: result.member_code ?? member.member_code,
  }, { status: 201 });
}
