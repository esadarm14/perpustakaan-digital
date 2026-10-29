"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import { DEMO_BOOKS, DEMO_LOANS, DEMO_MEMBERS } from "@/lib/data";
import { computeRecommendations, type Recommendation } from "@/lib/recommendations";

export default function Untukku() {
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const me = DEMO_MEMBERS[0];
  useEffect(() => { setRecs(computeRecommendations(me, DEMO_BOOKS, DEMO_LOANS, DEMO_MEMBERS)); }, []);
  const mine = DEMO_LOANS.filter((l) => l.member_id === me.id);
  return (<><h1>Untukku</h1><ConfigBanner />
    <p className="muted">Masuk sebagai {me.full_name} ({me.member_code}, kelas {me.class_name}) — di mode nyata, profil diambil dari klaim AG-xxxx dan API /api/recommendations.</p>
    <div className="card"><h2>Rekomendasi untukmu</h2>
      {recs.length === 0 ? <p>Belum ada rekomendasi — pinjam satu buku dulu, atau lihat <Link href="/katalog">Katalog</Link>.</p> :
      <div className="grid">{recs.map(({ book, reason }) => <article className="card" key={book.id}><h3><Link href={`/buku/${book.code}`}>{book.title}</Link></h3><p className="muted">{book.author} · {book.code}</p><p>{reason}</p></article>)}</div>}
      <p className="muted">Hanya buku tersedia &amp; belum pernah kamu pinjam yang ditampilkan.</p></div>
    <div className="card"><h2>Riwayatku</h2><table><thead><tr><th>Buku</th><th>Pinjam</th><th>Jatuh tempo</th><th>Status</th></tr></thead><tbody>{mine.map((l) => <tr key={l.id}><td>{l.book_title}</td><td>{l.borrowed_at}</td><td>{l.due_at}</td><td>{l.status}</td></tr>)}</tbody></table></div>
  </>);
}
