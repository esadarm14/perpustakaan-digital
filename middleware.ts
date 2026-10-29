import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Guard ringan: bila Supabase belum dikonfigurasi, jangan crash —
// biarkan halaman menampilkan banner mode demo. Penegakan peran yang
// sebenarnya ada di API routes + RLS Supabase, bukan di middleware ini.
export function middleware(_req: NextRequest) { return NextResponse.next(); }
export const config = { matcher: ["/sirkulasi", "/impor", "/laporan", "/pengaturan", "/untukku"] };
