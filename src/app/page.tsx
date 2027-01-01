"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ConfigBanner from "@/components/ConfigBanner";
import Illustration from "@/components/Illustration";
import BookPost from "@/components/BookPost";
import { coverColor } from "@/components/BookCover";
import Icon from "@/components/Icon";
import { SkeletonPost } from "@/components/Skeleton";
import { useMe } from "@/components/useMe";
import { formatTanggal, initials, keteranganJatuhTempo, statusEfektif } from "@/lib/format";
import { ROLES, type Book, type Loan } from "@/lib/types";

// Jumlah buku di feed sebelum pengguna diarahkan ke katalog lengkap.
const FEED_MAX = 12;
// /api/loans menyertakan judul buku sebagai relasi books(title).
type LoanRow = Loan & { books?: { title?: string } | null };

export default function Home() {
  const router = useRouter();
  const { me, isStaff, isGuest } = useMe();
  const [books, setBooks] = useState<Book[] | null>(null);
  const [loans, setLoans] = useState<LoanRow[] | null>(null);
  const [state, setState] = useState<"loading" | "login" | "ready" | "error">("loading");
  const [q, setQ] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const [booksResponse, loansResponse] = await Promise.all([fetch("/api/books"), fetch("/api/loans")]);
        if (booksResponse.status === 401) { setState("login"); return; }
        if (!booksResponse.ok) { setState("error"); return; }
        setBooks((await booksResponse.json()).books ?? []);
        setLoans(loansResponse.ok ? (await loansResponse.json()).loans ?? [] : []);
        setState("ready");
      } catch { setState("error"); }
    })();
  }, []);

  const total = books?.length ?? 0;
  const tersedia = books?.filter((book) => book.available > 0).length ?? 0;
  const aktif = (loans ?? []).filter((loan) => loan.status !== "dikembalikan").map((loan) => ({ ...loan, status: statusEfektif(loan) }));
  const terlambat = aktif.filter((loan) => loan.status === "terlambat").length;
  const categories = useMemo(() => {
    const map = new Map<string, { count: number; available: number; photo?: string | null }>();
    (books ?? []).forEach((b) => {
      if (!b.category) return;
      const c = map.get(b.category) ?? { count: 0, available: 0 };
      map.set(b.category, { count: c.count + 1, available: c.available + (b.available > 0 ? 1 : 0), photo: c.photo ?? b.cover_url });
    });
    return [...map.entries()].sort((a, b) => b[1].count - a[1].count);
  }, [books]);
  // Pilihan pustakawan lebih dulu, lalu buku lain yang bisa dipinjam.
  const feed = useMemo(() => {
    const all = books ?? [];
    return [...all.filter((b) => b.librarian_pick), ...all.filter((b) => !b.librarian_pick && b.available > 0)].slice(0, FEED_MAX);
  }, [books]);

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(q.trim() ? `/katalog?q=${encodeURIComponent(q.trim())}` : "/katalog");
  };

  if (state === "login") return (<>
    <ConfigBanner />
    <div className="empty-state">
      <Illustration name="masuk" />
      <h1>Perpustakaan Digital UPT SD Negeri Gunung Gede 03</h1>
      <p className="muted">Siswa masuk dengan NISN untuk meminjam dan memantau pinjaman. Pengunjung lain bisa masuk dengan Google untuk melihat katalog.</p>
      <Link className="btn" href="/login">Masuk</Link>
    </div>
  </>);

  return (<>
    <h1 className="sr-only">Beranda Perpustakaan Digital UPT SD Negeri Gunung Gede 03</h1>
    <ConfigBanner />
    <div className="home-layout">
      {state === "ready" && me && (
        <aside className="home-side" aria-label="Ringkasan">
          <div className="side-me">
            <span className="avatar" aria-hidden="true">{initials(me.full_name)}</span>
            <div><p><strong>{me.full_name}</strong></p><p className="muted">{me.role === "guest" ? "Tamu" : me.role === "member" ? (me.class_name ? `Siswa kelas ${me.class_name}` : "Siswa") : ROLES[me.role]}</p></div>
            <Link href="/profil">Profil</Link>
          </div>
          {isStaff ? (<>
            <section aria-label="Ringkasan perpustakaan">
              <ul className="stat-strip">
                <li><Link href="/katalog"><strong>{total}</strong><span>Judul buku</span></Link></li>
                <li><Link href="/katalog?status=tersedia"><strong>{tersedia}</strong><span>Tersedia</span></Link></li>
                <li><Link href="/sirkulasi"><strong>{aktif.length}</strong><span>Dipinjam</span></Link></li>
                <li><Link href="/sirkulasi?filter=terlambat" className={terlambat > 0 ? "alert" : undefined}><strong>{terlambat}</strong><span>Terlambat</span></Link></li>
              </ul>
            </section>
            <ul className="quick-links">
              <li><Link href="/sirkulasi">Catat peminjaman</Link></li>
              <li><Link href="/pindai">Tambah buku</Link></li>
              <li><Link href="/laporan">Buka laporan</Link></li>
            </ul>
          </>) : aktif.length > 0 && (
            <section aria-labelledby="pinjamanku">
              <h2 id="pinjamanku">Sedang kamu pinjam</h2>
              <ul className="mini-list">
                {aktif.map((l) => (
                  <li key={l.id} className={l.status === "terlambat" ? "late" : undefined}>
                    <strong>{l.books?.title ?? l.book_title ?? "Buku"}</strong>
                    <span>Kembalikan {formatTanggal(l.due_at)} ({keteranganJatuhTempo(l.due_at).toLowerCase()})</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      )}

      <div className="home-feed">
        <form className="search-wrap" role="search" onSubmit={search}>
          <Icon name="cari" size={20} />
          <input type="search" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari judul, penulis, atau ISBN" aria-label="Cari buku" />
        </form>

        {isGuest && <div className="callout info"><Icon name="info" size={20} /><p>Kamu masuk sebagai tamu dan bisa melihat katalog. Meminjam buku hanya untuk siswa yang punya NISN. <Link href="/lengkapi-profil">Saya siswa</Link></p></div>}
        {state === "loading" && <SkeletonPost />}
        {state === "error" && <div className="callout danger" role="alert"><Icon name="peringatan" size={20} /><p>Data perpustakaan belum dapat dimuat. Periksa koneksi internet lalu muat ulang halaman.</p></div>}

        {categories.length > 0 && (
          <nav aria-label="Kategori buku">
            <ul className="story-row">
              {categories.map(([name, c]) => (
                <li key={name}>
                  <Link className="story" href={`/katalog?kategori=${encodeURIComponent(name)}`} aria-label={`${name}: ${c.count} judul, ${c.available} tersedia`}>
                    <span className={`story-ring${c.available > 0 ? " on" : ""}`}>
                      <span className="story-face" style={{ ["--cover" as string]: coverColor(name) }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {c.photo ? <img src={c.photo} alt="" loading="lazy" /> : name[0]}
                      </span>
                    </span>
                    <span className="story-name">{name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {state === "ready" && total === 0 && (
          <div className="empty-state">
            <Illustration name="kosong" />
            <h2>Katalog masih kosong</h2>
            <p className="muted">Belum ada buku yang terdata.{isStaff && <> Tambahkan koleksi lewat <Link href="/impor">Impor banyak buku</Link>.</>}</p>
          </div>
        )}
        {state === "ready" && total > 0 && feed.length === 0 && (
          <div className="empty-state">
            <Illustration name="cari" />
            <h2>Semua buku sedang dipinjam</h2>
            <p className="muted">Buku yang sudah dikembalikan akan muncul lagi di sini.</p>
          </div>
        )}

        {feed.map((b) => <BookPost key={b.id} book={b} isStaff={isStaff} />)}

        {total > 0 && <p className="feed-end"><Link className="btn secondary" href="/katalog">Lihat semua {total} judul di katalog</Link></p>}
      </div>
    </div>
  </>);
}
