import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { requireAuth, rejectDemoWrite } from "@/lib/server/auth";
import { logActivity } from "@/lib/server/activity";
import { createActivationToken, hashActivationToken } from "@/lib/server/activation-security.mjs";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { auth, response } = await requireAuth(["admin", "librarian"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const demoErr = rejectDemoWrite(auth);
  if (demoErr) return demoErr;
  if (!auth.profileId) return NextResponse.json({ error: "Profil staf tidak ditemukan." }, { status: 403 });

  const { id } = await params;
  const adminSb = createAdminSupabase();
  if (!adminSb) return NextResponse.json({ error: "Layanan aktivasi belum dikonfigurasi di server." }, { status: 503 });

  const { data: member, error: memberError } = await adminSb
    .from("profiles")
    .select("id,school_id,full_name,member_code,role,user_id")
    .eq("id", id)
    .eq("school_id", auth.schoolId)
    .maybeSingle();
  if (memberError) return NextResponse.json({ error: "Anggota tidak dapat diperiksa. Coba lagi nanti." }, { status: 500 });
  if (!member || member.role !== "member" || member.user_id) {
    return NextResponse.json({ error: "Undangan hanya dapat dibuat untuk profil siswa yang belum aktif." }, { status: 409 });
  }

  const token = createActivationToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const { error } = await adminSb.from("activation_invites").upsert({
    school_id: member.school_id,
    profile_id: member.id,
    token_hash: hashActivationToken(token),
    created_by: auth.profileId,
    created_at: new Date().toISOString(),
    expires_at: expiresAt,
    consumed_at: null,
    consumed_by: null,
  }, { onConflict: "profile_id" });
  if (error) {
    const code = String((error as { code?: string }).code ?? "");
    if (code === "42P01" || code === "PGRST205" || code === "42501") {
      return NextResponse.json({ error: "Fitur undangan belum tersedia. Jalankan migration 008_activation_and_circulation.sql." }, { status: 503 });
    }
    return NextResponse.json({ error: "Undangan tidak dapat dibuat. Coba lagi nanti." }, { status: 500 });
  }

  logActivity({
    schoolId: auth.schoolId,
    actorId: auth.profileId,
    actorName: auth.name,
    actorRole: auth.role,
    action: "student.invite.create",
    entity: "profiles",
    entityId: member.id,
    details: `Menerbitkan undangan aktivasi untuk ${member.full_name} (${member.member_code}); token berlaku 7 hari`,
  });
  return NextResponse.json({ token, expires_at: expiresAt, member_name: member.full_name }, { status: 201 });
}
