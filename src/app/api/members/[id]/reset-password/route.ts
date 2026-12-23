import { NextResponse } from "next/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { requireAuth, rejectDemoWrite } from "@/lib/server/auth";
import { logActivity } from "@/lib/server/activity";
import { DEFAULT_STUDENT_PASSWORD } from "@/lib/server/nisn-login.mjs";

// POST /api/members/[id]/reset-password — guru (admin) atau pustakawan
// mengembalikan kata sandi siswa ke kata sandi awal sekolah. Kata sandi
// tidak pernah dicatat di log atau dikirim balik dalam respons.
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { auth, response } = await requireAuth(["admin", "librarian"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const demoErr = rejectDemoWrite(auth);
  if (demoErr) return demoErr;

  const { id } = await params;
  const adminSb = createAdminSupabase();
  if (!adminSb) return NextResponse.json({ error: "Service-role Supabase belum dikonfigurasi di server." }, { status: 503 });

  const { data: member, error: memberError } = await adminSb
    .from("profiles")
    .select("id,full_name,member_code,role,user_id,nisn")
    .eq("id", id)
    .eq("school_id", auth.schoolId)
    .maybeSingle();
  if (memberError) return NextResponse.json({ error: "Data siswa tidak dapat diperiksa. Coba lagi nanti." }, { status: 500 });
  if (!member) return NextResponse.json({ error: "Siswa tidak ditemukan di sekolah ini." }, { status: 404 });
  if (member.role !== "member") {
    return NextResponse.json({ error: "Reset ke kata sandi awal hanya untuk akun siswa. Kata sandi guru/pustakawan diubah lewat tombol Ubah." }, { status: 400 });
  }

  const who = `${member.full_name} (${member.member_code})`;
  if (!member.user_id) {
    // Belum pernah masuk: akunnya baru dibuat saat login pertama dengan
    // kata sandi awal, jadi tidak ada yang perlu direset.
    return NextResponse.json({
      ok: true, account: false,
      message: member.nisn
        ? `${member.full_name} belum pernah masuk. Ia bisa langsung masuk dengan NISN dan kata sandi awal.`
        : `${member.full_name} belum punya NISN. Isi NISN-nya dulu lewat tombol Ubah agar ia bisa masuk.`,
    });
  }

  const { error } = await adminSb.auth.admin.updateUserById(member.user_id as string, {
    password: DEFAULT_STUDENT_PASSWORD,
    user_metadata: { must_change_password: true },
  });
  if (error) {
    return NextResponse.json({ error: `Kata sandi gagal direset: ${error.message}` }, { status: 500 });
  }
  logActivity({
    schoolId: auth.schoolId, actorId: auth.profileId, actorName: auth.name, actorRole: auth.role,
    action: "member.password_reset", entity: "profiles", entityId: member.id,
    details: `Mengembalikan kata sandi ${who} ke kata sandi awal`,
  });
  return NextResponse.json({
    ok: true, account: true,
    message: `Kata sandi ${member.full_name} sudah dikembalikan ke kata sandi awal. Ia bisa masuk dengan NISN lalu menggantinya.`,
  });
}
