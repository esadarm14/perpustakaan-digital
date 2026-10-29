"use client";
import { useState } from "react";
import ConfigBanner from "@/components/ConfigBanner";
export default function Pengaturan() {
  const [role, setRole] = useState("admin"); const [msg, setMsg] = useState("");
  return (<><h1>Pengaturan Peran</h1><ConfigBanner />
    <div className="card"><p className="muted">Hanya <strong>Admin Perpustakaan</strong> yang dapat mengubah pengaturan penting. Pustakawan tidak dapat menghapus data atau mengubah pengaturan ini — ditegakkan di API server &amp; RLS, bukan hanya di UI.</p>
      <label>Peran saya (demo UI) <select value={role} onChange={(e) => setRole(e.target.value)}><option value="admin">Admin Perpustakaan (penuh)</option><option value="librarian">Pustakawan (kelola buku &amp; sirkulasi, tanpa hapus &amp; tanpa pengaturan penting)</option><option value="member">Anggota (katalog, Untukku, riwayat sendiri)</option></select></label>
      <p style={{ marginTop: 12 }}><button type="button" onClick={() => setMsg(role === "admin" ? "Pengaturan tersimpan (mode demo)." : "Ditolak: hanya admin yang boleh mengubah pengaturan penting.")}>Simpan pengaturan</button> {msg && <span>{msg}</span>}</p>
      <h3>Matriks peran</h3><table><thead><tr><th>Aksi</th><th>Admin</th><th>Pustakawan</th><th>Anggota</th></tr></thead><tbody>
        <tr><td>Kelola buku &amp; sirkulasi</td><td>✓</td><td>✓</td><td>—</td></tr>
        <tr><td>Hapus data</td><td>✓</td><td>—</td><td>—</td></tr>
        <tr><td>Ubah pengaturan penting</td><td>✓</td><td>—</td><td>—</td></tr>
        <tr><td>Katalog, Untukku, riwayat sendiri</td><td>✓</td><td>✓</td><td>✓</td></tr>
      </tbody></table>
    </div>
  </>);
}
