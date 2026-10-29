// Klien service-role Supabase — HANYA DI SERVER, JANGAN PERNAH diimpor
// dari komponen client. Kunci ini (SUPABASE_SERVICE_ROLE_KEY) melewati
// RLS, jadi setiap pemakaiannya harus didahului validasi peran/bisnis
// yang ketat di route yang memanggilnya. Nilai kunci tidak pernah
// ditulis ke repo, log, atau respons API; ia hanya dibaca dari env
// server (sudah diisi di dasbor Vercel).
import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

export function createAdminSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
