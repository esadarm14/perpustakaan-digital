"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import { ROLES as ROLE_NAMES, type Role } from "@/lib/types";

type MemberRow = { id: string; member_code: string; full_name: string; class_name?: string; role: Role };

// Daftar anggota dari API nyata. Server membatasi: Admin/Pustakawan
// melihat semua anggota sekolahnya, Anggota hanya melihat dirinya sendiri.
export default function Anggota() {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [state, setState] = useState<"loading" | "login" | "ready" | "error">("loading");
  useEffect(() => {
    (async () => {
      const res = await fetch("/api/members");
      if (res.status === 401) { setState("login"); return; }
      if (!res.ok) { setState("error"); return; }
      setMembers((await res.json()).members ?? []);
      setState("ready");
    })();
  }, []);
  if (state === "loading") return (<><h1>Anggota</h1><ConfigBanner /><div className="card"><p>Memuat…</p></div></>);
  if (state === "login") return (<><h1>Anggota</h1><ConfigBanner /><div className="card"><p>Silakan <Link href="/login">masuk</Link> dulu.</p></div></>);
  if (state === "error") return (<><h1>Anggota</h1><ConfigBanner /><div className="card"><p>Gagal memuat daftar anggota.</p></div></>);
  return (<><h1>Anggota</h1><ConfigBanner />
    <p className="muted">Halaman ini untuk Admin/Pustakawan. Anggota biasa hanya melihat profil &amp; riwayatnya sendiri lewat API yang menegakkan peran di server.</p>
    <div className="card">{members.length === 0 ? <p>Belum ada anggota terdaftar.</p> :
      <table><thead><tr><th>Kode</th><th>Nama</th><th>Kelas</th><th>Peran</th></tr></thead>
      <tbody>{members.map((m) => <tr key={m.id}><td><Link href={`/anggota/${m.member_code}`}>{m.member_code}</Link></td><td>{m.full_name}</td><td>{m.class_name || "—"}</td><td>{ROLE_NAMES[m.role]}</td></tr>)}</tbody></table>}</div>
  </>);
}
