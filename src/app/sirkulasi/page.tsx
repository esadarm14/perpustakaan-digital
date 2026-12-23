"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import PageHeader from "@/components/PageHeader";
import StatusBadge from "@/components/StatusBadge";
import Icon from "@/components/Icon";
import { MEMBER_CODE_RE } from "@/lib/member-code";
import { SkeletonBlock } from "@/components/Skeleton";
import { formatTanggal, keteranganJatuhTempo, statusEfektif } from "@/lib/format";
import type { Book } from "@/lib/types";

type ApiLoan = { id: string; book_id: string; member_id: string; due_at: string; borrowed_at: string; status: string; book_title?: string; member_name?: string; books?: { title?: string } | null; profiles?: { full_name?: string } | null };
type MemberRow = { id: string; member_code: string; full_name: string; class_name?: string; role: string };
type Action = "borrow" | "return";

// Sirkulasi: staf mencatat pinjam/kembali. Server (POST /api/loans) yang
// menegakkan izin, sekolah yang sama, dan stok. Pemindai kamera memakai
// BarcodeDetector bila tersedia; kalau tidak, kode diketik manual.
// QR buku berisi BK-xxxx dan QR kartu anggota berisi kode anggota (NISN siswa, atau AG-xxxx untuk guru).
function initials(name: string) {
  const p = name.trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase() || "?";
}

export default function Sirkulasi() {
  const [msg, setMsg] = useState<{ kind: "success" | "danger"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [loans, setLoans] = useState<ApiLoan[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [state, setState] = useState<"loading" | "login" | "ready" | "error">("loading");
  const [action, setAction] = useState<Action>("borrow");
  const [bookCode, setBookCode] = useState("");
  const [memberCode, setMemberCode] = useState("");
  const [memberQuery, setMemberQuery] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [filter, setFilter] = useState<"aktif" | "terlambat">("aktif");
  const [scanTarget, setScanTarget] = useState<"book" | "member" | null>(null);
  const [scanMsg, setScanMsg] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const scanActiveRef = useRef(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/loans");
      if (res.status === 401) { setState("login"); return; }
      if (!res.ok) { setState("error"); return; }
      setLoans((await res.json()).loans ?? []);
      setState("ready");
    } catch { setState("error"); }
  }, []);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("buku")) setBookCode(p.get("buku")!.toUpperCase());
    if (p.get("aksi") === "return") setAction("return");
    if (p.get("filter") === "terlambat") setFilter("terlambat");
    load();
    (async () => {
      try {
        const [m, b] = await Promise.all([fetch("/api/members"), fetch("/api/books")]);
        if (m.ok) setMembers((await m.json()).members ?? []);
        if (b.ok) setBooks((await b.json()).books ?? []);
      } catch { /* kode tetap bisa diketik manual */ }
    })();
  }, [load]);

  const bookById = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const selectedBook = books.find((b) => b.code === bookCode.trim().toUpperCase());
  const selectedMember = members.find((m) => m.member_code === memberCode.trim().toUpperCase());

  const stopScan = useCallback(() => {
    scanActiveRef.current = false;
    setScanTarget(null);
    if (videoRef.current?.srcObject) {
      (videoRef.current.srcObject as MediaStream).getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
  }, []);
  useEffect(() => stopScan, [stopScan]);
  const startScan = async (target: "book" | "member") => {
    const Detector = (window as unknown as { BarcodeDetector?: new () => { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
    if (!Detector) { setScanMsg("Browser ini belum mendukung pemindaian kamera. Ketik kodenya secara manual."); return; }
    const accepts = (raw: string) => (target === "book" ? raw.startsWith("BK-") : MEMBER_CODE_RE.test(raw));
    const label = target === "book" ? "QR buku (BK-xxxx)" : "QR kartu anggota (NISN atau AG-xxxx)";
    try {
      setScanMsg(""); setScanTarget(target); scanActiveRef.current = true;
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      if (!videoRef.current) { stream.getTracks().forEach((t) => t.stop()); return; }
      videoRef.current.srcObject = stream; await videoRef.current.play();
      const detector = new Detector();
      const tick = async () => {
        if (!scanActiveRef.current || !videoRef.current) return;
        const codes = await detector.detect(videoRef.current).catch(() => []);
        const raw = (codes[0]?.rawValue ?? "").trim().toUpperCase();
        if (raw) {
          if (accepts(raw)) {
            if (target === "book") setBookCode(raw);
            else { setMemberCode(raw); setMemberQuery(""); }
            setScanMsg(`Berhasil dipindai: ${raw}`);
            stopScan();
            return;
          }
          setScanMsg(`Yang terpindai (${raw}) bukan ${label}. Arahkan kamera ke QR yang benar.`);
        }
        if (scanActiveRef.current) requestAnimationFrame(tick);
      };
      tick();
    } catch {
      setScanMsg("Kamera tidak dapat diakses. Ketik kodenya secara manual.");
      stopScan();
    }
  };

  const send = async (payload: { book_code: string; member_code: string; action: Action }) => {
    setBusy(true); setMsg(null);
    try {
      const res = await fetch("/api/loans", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { setMsg({ kind: "danger", text: j.error ?? "Transaksi belum berhasil. Coba lagi." }); return false; }
      setMsg({ kind: "success", text: payload.action === "borrow" ? "Peminjaman tercatat. Jatuh tempo 14 hari dari hari ini." : "Pengembalian tercatat. Terima kasih!" });
      load();
      return true;
    } catch { setMsg({ kind: "danger", text: "Tidak dapat terhubung. Periksa koneksi internet lalu coba lagi." }); return false; }
    finally { setBusy(false); }
  };
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const ok = await send({ book_code: bookCode.trim().toUpperCase(), member_code: memberCode.trim().toUpperCase(), action });
    if (ok) { setBookCode(""); setMemberCode(""); setMemberQuery(""); }
  };

  const q = memberQuery.trim().toLowerCase();
  const suggestions = q.length === 0 ? [] : members.filter((m) =>
    m.full_name.toLowerCase().includes(q) || m.member_code.toLowerCase().includes(q)).slice(0, 6);
  const active = loans.filter((l) => l.status !== "dikembalikan")
    .map((l) => ({ ...l, status: statusEfektif(l) }))
    .sort((a, b) => a.due_at.localeCompare(b.due_at));
  const lateCount = active.filter((l) => l.status === "terlambat").length;
  const shown = filter === "terlambat" ? active.filter((l) => l.status === "terlambat") : active;

  return (<>
    <PageHeader icon="sirkulasi" eyebrow="Meja layanan" title="Sirkulasi"
      description="Catat peminjaman dan pengembalian buku. Pindai QR atau ketik kodenya." />
    <ConfigBanner />
    {state === "login" && <div className="card empty-state"><h2>Masuk untuk mengelola sirkulasi</h2><Link className="btn" href="/login">Masuk</Link></div>}
    {state !== "login" && (
      <div className="layout-2col">
        <section className="card sticky-card" aria-labelledby="form-transaksi">
          <h2 id="form-transaksi" style={{ marginTop: 0 }}>Transaksi baru</h2>
          <form onSubmit={submit} className="form-stack">
            <fieldset className="segmented">
              <legend>Jenis transaksi</legend>
              <label><input type="radio" name="action" value="borrow" checked={action === "borrow"} onChange={() => setAction("borrow")} /><Icon name="unduh" size={18} /> Pinjam</label>
              <label><input type="radio" name="action" value="return" checked={action === "return"} onChange={() => setAction("return")} /><Icon name="kembali" size={18} /> Kembalikan</label>
            </fieldset>

            <div>
              <label htmlFor="kode-buku">Buku</label>
              <div className="input-with-action">
                <input id="kode-buku" required placeholder="Kode buku, mis. BK-0001" value={bookCode} onChange={(e) => setBookCode(e.target.value.toUpperCase())} autoComplete="off" />
                <button type="button" className="secondary icon-btn" onClick={() => startScan("book")} aria-label="Pindai QR buku"><Icon name="kamera" size={20} /></button>
              </div>
              {bookCode && (selectedBook
                ? <span className="field-hint">📖 {selectedBook.title} — {selectedBook.available > 0 ? `${selectedBook.available} tersedia` : "semua eksemplar sedang dipinjam"}</span>
                : books.length > 0 && /^BK-\d{4}$/.test(bookCode) && <span className="field-hint">Kode ini tidak ada di katalog.</span>)}
            </div>

            <div>
              <label htmlFor="cari-anggota">Anggota</label>
              {selectedMember ? (
                <div className="selected-member">
                  <span className="avatar" aria-hidden="true">{initials(selectedMember.full_name)}</span>
                  <span className="grow"><strong>{selectedMember.full_name}</strong><br /><span style={{ fontSize: 13 }}>{selectedMember.member_code}{selectedMember.class_name ? ` · Kelas ${selectedMember.class_name}` : ""}</span></span>
                  <button type="button" onClick={() => { setMemberCode(""); setMemberQuery(""); }} aria-label="Ganti anggota"><Icon name="tutup" size={18} /></button>
                </div>
              ) : (<>
                <div className="input-with-action">
                  <input id="cari-anggota" placeholder="Ketik nama atau NISN" value={memberQuery || memberCode}
                    onChange={(e) => {
                      const v = e.target.value; setMemberQuery(v); setShowSuggestions(true);
                      setMemberCode(MEMBER_CODE_RE.test(v.trim().toUpperCase()) ? v.trim().toUpperCase() : "");
                    }}
                    onFocus={() => setShowSuggestions(true)} autoComplete="off" aria-autocomplete="list" aria-controls="saran-anggota" required={!memberCode} />
                  <button type="button" className="secondary icon-btn" onClick={() => startScan("member")} aria-label="Pindai kartu anggota"><Icon name="kamera" size={20} /></button>
                </div>
                {showSuggestions && suggestions.length > 0 && (
                  <ul className="suggest-list" id="saran-anggota">
                    {suggestions.map((m) => (
                      <li key={m.id}>
                        <button type="button" onClick={() => { setMemberCode(m.member_code); setMemberQuery(""); setShowSuggestions(false); }}>
                          <span>{m.full_name}{m.class_name ? ` · Kelas ${m.class_name}` : ""}</span><span className="code-tag">{m.member_code}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {showSuggestions && q.length > 1 && suggestions.length === 0 && !memberCode && <span className="field-hint">Tidak ditemukan. Periksa ejaan atau ketik kode AG-xxxx.</span>}
              </>)}
            </div>

            <video ref={videoRef} className="scan-video" style={{ display: scanTarget ? "block" : "none" }} playsInline muted aria-label="Pratinjau kamera pemindai" />
            {scanTarget && <button type="button" className="outlined" onClick={stopScan}>Batalkan pemindaian</button>}
            {scanMsg && <p className="field-hint" role="status">{scanMsg}</p>}

            <button type="submit" disabled={busy}>{busy ? "Menyimpan…" : action === "borrow" ? "Catat peminjaman" : "Catat pengembalian"}</button>
            {msg && <div className={`callout ${msg.kind}`} role={msg.kind === "danger" ? "alert" : "status"}><Icon name={msg.kind === "success" ? "cek" : "peringatan"} size={20} /><p>{msg.text}</p></div>}
            {action === "borrow" && <p className="field-hint" style={{ margin: 0 }}>Masa pinjam 14 hari. Kartu anggota yang kedaluwarsa tidak bisa dipakai meminjam.</p>}
          </form>
        </section>

        <section className="card" aria-labelledby="daftar-pinjaman">
          <div className="section-head" style={{ marginBottom: 10 }}>
            <h2 id="daftar-pinjaman">Sedang dipinjam</h2>
          </div>
          <div className="filter-tabs" role="group" aria-label="Filter pinjaman">
            <button type="button" className="chip" aria-pressed={filter === "aktif"} onClick={() => setFilter("aktif")}>Semua <span className="chip-count">{active.length}</span></button>
            <button type="button" className="chip" aria-pressed={filter === "terlambat"} onClick={() => setFilter("terlambat")}>Terlambat <span className="chip-count">{lateCount}</span></button>
          </div>
          {state === "loading" && <SkeletonBlock lines={3} />}
          {state === "error" && <div className="callout danger" role="alert"><Icon name="peringatan" size={20} /><p>Daftar pinjaman belum dapat dimuat. Muat ulang halaman.</p></div>}
          {state === "ready" && shown.length === 0 && (
            <div className="empty-state"><span className="page-header-icon tone-success" style={{ margin: "0 auto" }}><Icon name="cek" /></span>
              <h3>{filter === "terlambat" ? "Tidak ada yang terlambat" : "Tidak ada pinjaman aktif"}</h3>
              <p className="muted">{filter === "terlambat" ? "Semua buku dikembalikan tepat waktu." : "Peminjaman yang dicatat akan muncul di sini."}</p></div>
          )}
          {state === "ready" && shown.length > 0 && (
            <ul className="loan-list">
              {shown.map((l) => {
                const late = l.status === "terlambat";
                const b = bookById.get(l.book_id); const m = memberById.get(l.member_id);
                return (
                  <li key={l.id} className={`loan-item${late ? " late" : ""}`}>
                    <span className={`page-header-icon ${late ? "tone-danger" : "tone-primary"}`}><Icon name={late ? "peringatan" : "buku"} size={20} /></span>
                    <div style={{ minWidth: 0 }}>
                      <p className="loan-title">{l.books?.title ?? l.book_title ?? b?.title ?? "—"}</p>
                      <p className="loan-sub">{l.profiles?.full_name ?? l.member_name ?? m?.full_name ?? "—"}{m?.class_name ? ` · Kelas ${m.class_name}` : ""}</p>
                    </div>
                    <div className="loan-side">
                      <StatusBadge status={l.status} />
                      <span className="loan-due">Jatuh tempo {formatTanggal(l.due_at)} · {keteranganJatuhTempo(l.due_at)}</span>
                      {b && m && <button type="button" className="text" style={{ minHeight: 32, padding: "4px 10px", fontSize: 13 }} disabled={busy}
                        onClick={() => send({ book_code: b.code, member_code: m.member_code, action: "return" })}>
                        <Icon name="kembali" size={16} /> Kembalikan</button>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    )}
  </>);
}
