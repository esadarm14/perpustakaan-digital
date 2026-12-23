import Icon from "./Icon";

// Penanda mode demo yang ringkas. Detail teknis untuk pemasang aplikasi
// disembunyikan di panel "Selengkapnya" agar tidak membingungkan pengguna.
export default function ConfigBanner() {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return null;
  return (
    <div className="demo-banner" role="note">
      <Icon name="info" size={20} />
      <details>
        <summary>Mode demo — data di halaman ini hanya contoh dan perubahan tidak disimpan</summary>
        <p>
          Untuk administrator: hubungkan database sekolah dengan mengisi <code>NEXT_PUBLIC_SUPABASE_URL</code> dan{" "}
          <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, lalu jalankan migrasi di folder <code>supabase/</code>. Panduan lengkap ada di <code>DEPLOY.md</code>.
        </p>
      </details>
    </div>
  );
}
