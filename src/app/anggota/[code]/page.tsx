import { notFound } from "next/navigation";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import { DEMO_LOANS, DEMO_MEMBERS } from "@/lib/data";
export default function ProfilAnggota({ params }: { params: { code: string } }) {
  const m = DEMO_MEMBERS.find((x) => x.member_code.toLowerCase() === params.code.toLowerCase());
  if (!m) return notFound();
  const history = DEMO_LOANS.filter((l) => l.member_id === m.id);
  return (<><p><Link href="/anggota">← Daftar anggota</Link></p><h1>{m.full_name}</h1><ConfigBanner />
    <div className="card"><p><strong>Kode anggota:</strong> {m.member_code} · <strong>Kelas:</strong> {m.class_name || "—"} · <strong>Peran:</strong> {m.role}</p></div>
    <div className="card"><h2>Riwayat peminjaman</h2>{history.length === 0 ? <p>Belum ada riwayat.</p> : <table><thead><tr><th>Buku</th><th>Pinjam</th><th>Jatuh tempo</th><th>Status</th></tr></thead><tbody>{history.map((l) => <tr key={l.id}><td>{l.book_title}</td><td>{l.borrowed_at}</td><td>{l.due_at}</td><td>{l.status}</td></tr>)}</tbody></table>}</div>
  </>);
}
