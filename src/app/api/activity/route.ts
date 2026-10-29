import { NextResponse } from "next/server";
import { requireAuth, rejectDemoWrite } from "@/lib/server/auth";
import { createAdminSupabase } from "@/lib/supabase/admin";

// GET /api/activity — KHUSUS Admin. Mengembalikan 200 log aktivitas
// terbaru sekolah ini + daftar admin/pustakawan dengan status kehadiran
// (last_seen_at) untuk halaman /aktivitas.
//
// Tahan terhadap migration 007 yang belum dijalankan: bila kolom
// details/actor_name/actor_role/last_seen_at belum ada, API tetap
// mengembalikan data lama (select("*") tidak gagal karena kolom yang
// belum ada) beserta flag migrationMissing=true, dan halaman menampilkan
// pesan yang jelas, bukan crash.
function is42703(e: unknown) { return (e as { code?: string })?.code === "42703"; }

export async function GET() {
  const { auth, response } = await requireAuth(["admin"]);
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const demoErr = rejectDemoWrite(auth); if (demoErr) return demoErr;
  const adminSb = createAdminSupabase();
  if (!adminSb) return NextResponse.json({ error: "Service-role Supabase belum dikonfigurasi di server." }, { status: 503 });

  let migrationMissing = false;

  // Deteksi kolom baru migration 007 (probe ringan).
  const probe = await adminSb.from("activity_logs").select("details").limit(1);
  if (probe.error && is42703(probe.error)) migrationMissing = true;

  const { data: logs, error: logErr } = await adminSb
    .from("activity_logs")
    .select("*")
    .eq("school_id", auth.schoolId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (logErr) return NextResponse.json({ error: logErr.message }, { status: 500 });

  // Daftar staf (admin + pustakawan) untuk kartu "Admin online" dan filter.
  let staff: { id: string; full_name: string; role: string; last_seen_at: string | null }[] = [];
  const s1 = await adminSb.from("profiles")
    .select("id,full_name,role,last_seen_at")
    .eq("school_id", auth.schoolId)
    .in("role", ["admin", "librarian"])
    .order("full_name");
  if (s1.error && is42703(s1.error)) {
    migrationMissing = true;
    const s2 = await adminSb.from("profiles")
      .select("id,full_name,role")
      .eq("school_id", auth.schoolId)
      .in("role", ["admin", "librarian"])
      .order("full_name");
    if (s2.error) return NextResponse.json({ error: s2.error.message }, { status: 500 });
    staff = (s2.data ?? []).map((r) => ({ id: r.id, full_name: r.full_name, role: r.role, last_seen_at: null }));
  } else if (s1.error) {
    return NextResponse.json({ error: s1.error.message }, { status: 500 });
  } else {
    staff = (s1.data ?? []).map((r) => ({ id: r.id, full_name: r.full_name, role: r.role, last_seen_at: r.last_seen_at ?? null }));
  }

  return NextResponse.json({ logs: logs ?? [], staff, migrationMissing });
}
