"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";

// Halaman Riwayat Aktivitas — KHUSUS Admin (server menolak non-admin
// dengan 403 lewat /api/activity).
// - Kartu "Admin online": admin & pustakawan sekolah ini; "Online" (hijau)
//   bila last_seen_at <= 5 menit lalu, selebihnya "Terakhir aktif: …".
//   last_seen_at diisi otomatis server setiap request terautentikasi
//   (heartbeat di requireAuth, migration 007).
// - Daftar 200 aktivitas terbaru: filter admin, jenis aktivitas, dan
//   pencarian teks pada detail.
// - Tahan terhadap migration 007 yang belum dijalankan: API
//   mengembalikan flag migrationMissing dan halaman menampilkan pesan
//   yang jelas, bukan crash.

type LogRow = {
  id: string; action: string; entity: string; entity_id: string | null;
  details: string | null; actor_id: string | null;
  actor_name: string | null; actor_role: string | null; created_at: string;
};
type StaffRow = { id: string; full_name: string; role: string; last_seen_at: string | null };

const BULAN_ID = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const pad = (n: number) => String(n).padStart(2, "0");

// Konversi ke zona Asia/Jakarta (WIB, zona sekolah) tanpa bergantung
// pada locale perangkat — pola yang sama dipakai di halaman kartu.
function toWib(iso: string): Date {
  return new Date(new Date(iso).toLocaleString("en-US", { timeZone: "Asia/Jakarta" }));
}
function formatWaktu(iso: string): string {
  const d = toWib(iso);
  return `${d.getDate()} ${BULAN_ID[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function waktuRelatif(iso: string | null): string {
  if (!iso) return "belum pernah";
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 0) return "baru saja";
  const mnt = Math.floor(diff / 60000);
  if (mnt < 1) return "baru saja";
  if (mnt < 60) return `${mnt} menit lalu`;
  const jam = Math.floor(mnt / 60);
  if (jam < 24) return `${jam} jam lalu`;
  return `${Math.floor(jam / 24)} hari lalu`;
}
const ONLINE_MS = 5 * 60 * 1000;
function isOnline(lastSeen: string | null): boolean {
  if (!lastSeen) return false;
  return Date.now() - new Date(lastSeen).getTime() <= ONLINE_MS;
}

const ACTION_LABEL: Record<string, string> = {
  "member.create": "Menambah anggota",
  "member.update": "Mengubah data anggota",
  "member.bulk_import": "Impor massal anggota",
  "member.password_reset": "Reset kata sandi",
  "book.create": "Menambah buku",
  "book.update": "Mengubah buku",
  "book.delete": "Menghapus buku",
  "book.bulk_import": "Impor massal buku",
  "loan.create": "Mencatat peminjaman",
  "loan.return": "Mengembalikan buku",
  "student.activate": "Aktivasi akun mandiri",
  "student.first_login": "Masuk pertama dengan NISN",
  // Format log lama (sebelum helper aktivitas dipakai):
  "borrow": "Mencatat peminjaman",
  "update_member": "Mengubah data anggota",
};
const actionLabel = (a: string) => ACTION_LABEL[a] ?? a;
const ROLE_LABEL: Record<string, string> = { admin: "Admin", librarian: "Pustakawan", member: "Siswa" };
const roleLabel = (r: string | null) => (r && ROLE_LABEL[r]) || r || "—";

export default function AktivitasPage() {
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [migrationMissing, setMigrationMissing] = useState(false);
  const [state, setState] = useState<"loading" | "ready" | "denied" | "error">("loading");
  const [errMsg, setErrMsg] = useState("");
  const [fAdmin, setFAdmin] = useState("");
  const [fAction, setFAction] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/activity");
      if (res.status === 401 || res.status === 403) { setState("denied"); return; }
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { setState("error"); setErrMsg(String(j.error ?? res.status)); return; }
      setLogs(j.logs ?? []);
      setStaff(j.staff ?? []);
      setMigrationMissing(Boolean(j.migrationMissing));
      setState("ready");
    })().catch(() => { setState("error"); setErrMsg("Gagal menghubungi server."); });
  }, []);

  const actions = useMemo(() => [...new Set(logs.map((l) => l.action))].sort(), [logs]);
  const filtered = useMemo(() => logs.filter((l) => {
    if (fAdmin && l.actor_id !== fAdmin) return false;
    if (fAction && l.action !== fAction) return false;
    if (q) {
      const hay = `${l.details ?? ""} ${l.actor_name ?? ""} ${actionLabel(l.action)}`.toLowerCase();
      if (!hay.includes(q.toLowerCase())) return false;
    }
    return true;
  }), [logs, fAdmin, fAction, q]);
  const onlineCount = staff.filter((s) => isOnline(s.last_seen_at)).length;

  if (state === "loading") return (<><h1>Aktivitas</h1><ConfigBanner /><div className="card"><p>Memuat…</p></div></>);
  if (state === "denied") return (<><h1>Aktivitas</h1><ConfigBanner /><div className="card"><p>Halaman ini khusus Admin Perpustakaan.</p><p><Link href="/">← Beranda</Link></p></div></>);
  if (state === "error") return (<><h1>Aktivitas</h1><ConfigBanner /><div className="card"><p>Gagal memuat riwayat aktivitas: {errMsg}</p><p><Link href="/">← Beranda</Link></p></div></>);

  return (<><h1>Aktivitas</h1><ConfigBanner />
    {migrationMissing && (
      <div className="card" style={{ borderLeft: "4px solid #b26a00" }}>
        <p><strong>Perhatian:</strong> migrasi <code>007_activity_presence.sql</code> belum dijalankan di database, sehingga status online dan detail aktivitas belum lengkap.</p>
        <p className="muted">Jalankan file <code>supabase/migrations/007_activity_presence.sql</code> di SQL Editor Supabase, lalu muat ulang halaman ini. Log lama tetap tampil di bawah.</p>
      </div>
    )}
    <div className="card">
      <h2 style={{ marginTop: 0 }}>Admin online <span className="muted" style={{ fontWeight: "normal" }}>({onlineCount} online)</span></h2>
      {staff.length === 0 ? <p className="muted">Belum ada admin/pustakawan terdaftar.</p> : (
        <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 8 }}>
          {staff.map((s) => {
            const online = isOnline(s.last_seen_at);
            return (
              <li key={s.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span aria-hidden="true" style={{
                  width: 12, height: 12, borderRadius: "50%", flexShrink: 0,
                  background: online ? "#1a7f37" : "#9aa0a6",
                  boxShadow: online ? "0 0 0 3px rgba(26,127,55,.18)" : "none",
                }} />
                <span><strong>{s.full_name}</strong> <span className="muted">· {roleLabel(s.role)}</span></span>
                <span className="muted" style={{ marginLeft: "auto", color: online ? "#1a7f37" : undefined, fontWeight: online ? 600 : undefined }}>
                  {migrationMissing && !s.last_seen_at ? "—" : online ? "Online" : `Terakhir aktif: ${waktuRelatif(s.last_seen_at)}`}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <p className="muted" style={{ marginBottom: 0 }}>Status "Online" berarti admin tersebut membuka aplikasi dalam 5 menit terakhir.</p>
    </div>
    <div className="card">
      <h2 style={{ marginTop: 0 }}>Riwayat aktivitas</h2>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
        <label>Admin <select value={fAdmin} onChange={(e) => setFAdmin(e.target.value)}>
          <option value="">Semua</option>
          {staff.map((s) => <option key={s.id} value={s.id}>{s.full_name} ({roleLabel(s.role)})</option>)}
        </select></label>
        <label>Jenis aktivitas <select value={fAction} onChange={(e) => setFAction(e.target.value)}>
          <option value="">Semua</option>
          {actions.map((a) => <option key={a} value={a}>{actionLabel(a)}</option>)}
        </select></label>
        <label>Cari <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="cari di detail…" style={{ minWidth: 200 }} /></label>
      </div>
      {filtered.length === 0 ? <p className="muted">Belum ada aktivitas yang cocok dengan filter.</p> : (
        <div style={{ overflowX: "auto" }}>
          <table><thead><tr><th>Waktu</th><th>Admin</th><th>Aktivitas</th><th>Detail</th></tr></thead>
            <tbody>{filtered.map((l) => (
              <tr key={l.id}>
                <td style={{ whiteSpace: "nowrap" }}>{formatWaktu(l.created_at)}</td>
                <td>{l.actor_name ?? "—"}{l.actor_role ? <span className="muted"> · {roleLabel(l.actor_role)}</span> : null}</td>
                <td style={{ whiteSpace: "nowrap" }}>{actionLabel(l.action)}</td>
                <td>{l.details ?? <span className="muted">—</span>}</td>
              </tr>
            ))}</tbody></table>
        </div>
      )}
      <p className="muted">Menampilkan {filtered.length} dari {logs.length} aktivitas terbaru (maksimal 200).</p>
    </div>
  </>);
}
