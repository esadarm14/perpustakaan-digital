import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/server/auth";
import { getGuest } from "@/lib/server/guest";
import { createServerSupabase } from "@/lib/supabase/server";

// Peran pengguna yang sedang login, dibaca dari profil server.
// Pilihan login di client TIDAK pernah dipakai di sini: peran selalu
// berasal dari tabel profiles yang ditegakkan requireAuth + RLS.
// Sudah masuk tetapi tanpa profil -> role "guest" (hanya melihat katalog).
// Mengembalikan 401 bila belum login.
export async function GET() {
  const { auth, response } = await requireAuth(["admin", "librarian", "member"]);
  const guest = response?.status === 401 ? await getGuest() : null;
  if (guest) return NextResponse.json({ demo: false, role: "guest", profile_id: null, member_code: null, full_name: guest.name, class_name: "" });
  if (response || !auth) return response ?? NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (auth.demo) {
    return NextResponse.json({
      demo: true, role: "admin", school_id: auth.schoolId, profile_id: null,
      member_code: null, full_name: "Mode demo", class_name: "",
    });
  }
  const sb = (await createServerSupabase())!;
  const { data: profile } = await sb.from("profiles").select("id,school_id,role,member_code,full_name,class_name").eq("id", auth.profileId!).single();
  if (!profile) return NextResponse.json({ error: "Profil tidak ditemukan" }, { status: 404 });
  // Nama sekolah diambil dari tabel schools (bukan hardcode) — dipakai
  // antara lain oleh halaman kartu anggota.
  const { data: school } = await sb.from("schools").select("name").eq("id", profile.school_id).single();
  return NextResponse.json({
    demo: false, role: profile.role, school_id: profile.school_id, profile_id: profile.id,
    member_code: profile.member_code, full_name: profile.full_name, class_name: profile.class_name ?? "",
    school_name: school?.name ?? null,
  });
}
