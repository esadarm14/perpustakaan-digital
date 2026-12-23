import { NextResponse } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { EmailOtpType } from "@supabase/supabase-js";

// Tautan email Supabase dengan token_hash (reset kata sandi, konfirmasi
// email). Berbeda dengan /auth/callback?code=..., cara ini TIDAK perlu
// dibuka di browser yang sama dengan tempat permintaan dibuat, jadi tetap
// berhasil walau email dibuka di HP atau aplikasi Gmail.
// Agar dipakai, template email "Reset Password" di dasbor Supabase harus
// menautkan ke:
//   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery
const ALLOWED: EmailOtpType[] = ["recovery", "email", "signup", "invite", "magiclink", "email_change"];

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = url.origin;
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const failTarget = `${origin}/lupa-password?gagal=1`;
  if (!tokenHash || !type || !ALLOWED.includes(type) || !supabaseUrl || !supabaseKey) {
    return NextResponse.redirect(failTarget);
  }

  const response = NextResponse.redirect(`${origin}${type === "recovery" ? "/ganti-password" : "/"}`);
  const cookieStore = await cookies();
  const sb = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (all: { name: string; value: string; options: CookieOptions }[]) => { all.forEach(({ name, value, options }) => response.cookies.set(name, value, options)); },
    },
  });
  const { error } = await sb.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) {
    response.headers.set("Location", failTarget);
    return response;
  }
  return response;
}
