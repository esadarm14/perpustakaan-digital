export default function ConfigBanner() {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return null;
  return (
    <div className="banner">
      <strong>Mode demo — Supabase belum dikonfigurasi.</strong>{" "}
      Halaman ini menampilkan data contoh (bukan data nyata). Isi <code>NEXT_PUBLIC_SUPABASE_URL</code> dan{" "}
      <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> di dashboard Vercel / <code>.env.local</code> lalu jalankan migration di <code>supabase/</code> untuk data nyata. Lihat <code>DEPLOY.md</code>.
    </div>
  );
}
