import { createAdminSupabase } from "@/lib/supabase/admin";

// Pencatatan riwayat aktivitas admin/pustakawan/siswa ke activity_logs.
// Dipakai service-role client (server saja) agar pencatatan tidak
// bergantung pada kebijakan RLS sesi pengguna.
//
// FIRE-AND-FORGET: fungsi ini TIDAK PERNAH throw. Kegagalan pencatatan
// (mis. migration 007 belum dijalankan sehingga kolom details belum ada)
// ditelan diam-diam agar aksi utama (tambah anggota, pinjam buku, dsb.)
// tidak pernah gagal hanya karena lognya gagal. Route memanggilnya TANPA
// await: void logActivity({...}).
//
// Kode aksi yang dipakai (konsisten di semua route):
//   member.create, member.update, member.bulk_import, member.password_reset,
//   book.create, book.update, book.delete, book.bulk_import,
//   loan.create, loan.return, student.activate
// (Dua kode lama "borrow" dan "update_member" masih ada di data lama dan
// dipetakan ke label yang sama di halaman /aktivitas.)
//
// ATURAN ISI: details berbahasa Indonesia yang informatif, TAPI tanpa
// data sensitif — JANGAN PERNAH mencatat kata sandi atau email sintetis
// internal (<username>@login.perpustakaan.local).

export interface ActivityInput {
  schoolId: string;
  actorId: string | null;
  actorName: string | null;
  actorRole: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  details?: string | null;
}

export function logActivity(input: ActivityInput): void {
  // Jalankan asinkron tanpa memblokir route; semua error ditelan.
  void (async () => {
    try {
      const adminSb = createAdminSupabase();
      if (!adminSb) return;
      await adminSb.from("activity_logs").insert({
        school_id: input.schoolId,
        actor_id: input.actorId ?? null,
        actor_name: input.actorName ?? null,
        actor_role: input.actorRole ?? null,
        action: input.action,
        entity: input.entity,
        entity_id: input.entityId ?? null,
        details: input.details ?? null,
      });
    } catch {
      // Log bersifat pelengkap — kegagalan tidak boleh mengganggu aksi utama.
    }
  })();
}

// Label peran untuk detail log & halaman aktivitas.
export function roleLabel(role: string | null | undefined): string {
  if (role === "admin") return "Admin";
  if (role === "librarian") return "Pustakawan";
  if (role === "member") return "Siswa";
  return role ?? "—";
}
