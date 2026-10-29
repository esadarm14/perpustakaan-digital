import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import { DEMO_MEMBERS } from "@/lib/data";
import { ROLES as ROLE_NAMES } from "@/lib/types";
export default function Anggota() {
  return (<><h1>Anggota</h1><ConfigBanner />
    <p className="muted">Halaman ini untuk Admin/Pustakawan. Anggota biasa hanya melihat profil &amp; riwayatnya sendiri lewat API yang menegakkan peran di server.</p>
    <div className="card"><table><thead><tr><th>Kode</th><th>Nama</th><th>Kelas</th><th>Peran</th></tr></thead>
    <tbody>{DEMO_MEMBERS.map((m) => <tr key={m.id}><td><Link href={`/anggota/${m.member_code}`}>{m.member_code}</Link></td><td>{m.full_name}</td><td>{m.class_name || "—"}</td><td>{ROLE_NAMES[m.role]}</td></tr>)}</tbody></table></div>
  </>);
}
