import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";

export function createServerSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const store = cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (all: { name: string; value: string; options: Parameters<ReturnType<typeof cookies>["set"]>[2] }[]) => { try { all.forEach(({ name, value, options }) => store.set(name, value, options)); } catch { /* read-only saat render statis */ } },
    },
  });
}
// Service-role hanya di server, hanya bila env tersedia. Jangan pernah
// mengimpor file ini dari komponen client.
export function hasServiceRole(): boolean { return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY); }
