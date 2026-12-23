"use client";
import ConfigBanner from "@/components/ConfigBanner";
import PageHeader from "@/components/PageHeader";
import Icon from "@/components/Icon";
import { useMe } from "@/components/useMe";
import { ROLES } from "@/lib/types";

// Ringkasan hak akses tiap peran. Hak akses ditegakkan di server; halaman
// ini hanya menjelaskannya kepada pengelola.
const ROWS: { aksi: string; admin: boolean; librarian: boolean; member: boolean }[] = [
  { aksi: "Melihat katalog, rekomendasi, dan riwayat sendiri", admin: true, librarian: true, member: true },
  { aksi: "Mencatat peminjaman dan pengembalian", admin: true, librarian: true, member: false },
  { aksi: "Menambah dan mengimpor buku", admin: true, librarian: true, member: false },
  { aksi: "Melihat laporan dan daftar anggota", admin: true, librarian: true, member: false },
  { aksi: "Menambah atau mengubah anggota", admin: true, librarian: false, member: false },
  { aksi: "Menghapus data", admin: true, librarian: false, member: false },
  { aksi: "Melihat log aktivitas", admin: true, librarian: false, member: false },
];

function Mark({ ok }: { ok: boolean }) {
  return ok
    ? <span className="status-badge success" aria-label="Boleh"><Icon name="cek" size={14} /></span>
    : <span className="status-badge" aria-label="Tidak boleh" style={{ opacity: 0.6 }}>—</span>;
}

export default function Pengaturan() {
  const { me } = useMe();
  return (<>
    <PageHeader icon="pengaturan" eyebrow="Pengelolaan" title="Peran & hak akses"
      description="Siapa boleh melakukan apa di perpustakaan digital ini." />
    <ConfigBanner />
    {me && <div className="callout info"><Icon name="info" size={20} /><p>Kamu masuk sebagai <strong>{ROLES[me.role]}</strong>.</p></div>}
    <section className="card">
      <div className="table-wrap"><table>
        <thead><tr><th>Aksi</th><th>Admin</th><th>Pustakawan</th><th>Siswa</th></tr></thead>
        <tbody>{ROWS.map((r) => (
          <tr key={r.aksi}><td>{r.aksi}</td><td><Mark ok={r.admin} /></td><td><Mark ok={r.librarian} /></td><td><Mark ok={r.member} /></td></tr>
        ))}</tbody>
      </table></div>
      <p className="field-hint">Peran seseorang ditentukan oleh admin saat menambahkan anggota. Untuk mengubah peran, hubungi admin perpustakaan.</p>
    </section>
  </>);
}
