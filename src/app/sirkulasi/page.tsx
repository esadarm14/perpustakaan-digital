"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";

type ApiLoan = { id: string; due_at: string; status: string; book_title?: string; member_name?: string; books?: { title?: string } | null; profiles?: { full_name?: string } | null };
type MemberRow = { id: string; member_code: string; full_name: string; class_name?: string; role: string };

// Tabel sirkulasi memakai data nyata dari GET /api/loans. Form pinjam/
// kembali tetap memakai POST /api/loans yang sama (server hanya mengizinkan
// Admin/Pustakawan, memeriksa school_id, dan menolak bila stok habis).
// Siswa TIDAK perlu login agar pinjaman tercatat: admin/pustakawan yang
// mencatatnya, dan riwayat itu otomatis muncul di akun siswa lewat
// GET /api/loans yang difilter ke member_id sendiri.
// Pemindai kamera (BarcodeDetector bila tersedia, fallback input manual)
// membaca QR buku (BK-xxxx) dan QR kartu anggota (AG-xxxx) — kedua QR
// itu berisi kodenya saja, sehingga hasil pindai langsung mengisi field
// yang sesuai. Bila kamera tidak mendukung formatnya, ketik manual.
export default function Sirkulasi() {
  const [msg, setMsg] = useState("");
  const [loans, setLoans] = useState<ApiLoan[]>([]);
  const [state, setState] = useState<"loading" | "login" | "ready" | "error">("loading");
  const [bookCode, setBookCode] = useState("");
  const [memberCode, setMemberCode] = useState("");
  const [memberQuery, setMemberQuery] = useState("");
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [scanTarget, setScanTarget] = useState<"book" | "member" | null>(null);
  const [scanMsg, setScanMsg] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const scanTargetRef = useRef<"book" | "member" | null>(null);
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
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    // Daftar anggota untuk pencarian (staf melihat semua anggota sekolahnya;
    // anggota biasa hanya dirinya sendiri — server yang menegakkan itu).
    (async () => {
      try {
        const res = await fetch("/api/members");
        if (res.ok) setMembers((await res.json()).members ?? []);
      } catch { /* pencarian tetap bisa lewat kode manual */ }
    })();
  }, []);
  const stopScan = useCallback(() => {
    scanActiveRef.current = false;
    setScanTarget(null);
    if (videoRef.current?.srcObject) {
      (videoRef.current.srcObject as MediaStream).getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
  }, []);
  const startScan = async (target: "book" | "member") => {
    const Detector = (window as unknown as { BarcodeDetector?: new () => { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
    if (!Detector) { setScanMsg("Pemindai kamera tidak tersedia di browser ini — ketik kode secara manual."); return; }
    const prefix = target === "book" ? "BK-" : "AG-";
    const label = target === "book" ? "buku (BK-xxxx)" : "kartu anggota (AG-xxxx)";
    try {
      setScanMsg(""); setScanTarget(target); scanTargetRef.current = target; scanActiveRef.current = true;
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      if (!videoRef.current) { stream.getTracks().forEach((t) => t.stop()); return; }
      videoRef.current.srcObject = stream; await videoRef.current.play();
      const detector = new Detector();
      const tick = async () => {
        if (!scanActiveRef.current || !videoRef.current) return;
        const codes = await detector.detect(videoRef.current).catch(() => []);
        const raw = (codes[0]?.rawValue ?? "").trim().toUpperCase();
        if (raw) {
          if (raw.startsWith(prefix)) {
            if (target === "book") setBookCode(raw);
            else {
              setMemberCode(raw);
              const hit = members.find((m) => m.member_code === raw);
              setMemberQuery(hit ? `${hit.full_name} (${hit.member_code})` : raw);
            }
            setScanMsg(`Terpindai: ${raw}`);
            stopScan();
          } else {
            setScanMsg(`Kode yang terpindai (${raw}) bukan ${label} — arahkan kamera ke QR yang benar.`);
          }
        }
        if (scanActiveRef.current) requestAnimationFrame(tick);
      };
      tick();
    } catch {
      setScanMsg("Kamera tidak dapat diakses. Ketik kode secara manual.");
      stopScan();
    }
  };
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/loans", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ book_code: bookCode.trim().toUpperCase(), member_code: memberCode.trim().toUpperCase(), action: fd.get("action") }) });
    const j = await res.json(); setMsg(res.ok ? "Tersimpan." : `Gagal: ${j.error ?? res.status}`);
    if (res.ok) load();
  };
  const q = memberQuery.trim().toLowerCase();
  const suggestions = q.length === 0 ? [] : members.filter((m) =>
    m.full_name.toLowerCase().includes(q) || m.member_code.toLowerCase().includes(q)).slice(0, 8);
  const active = loans.filter((l) => l.status !== "dikembalikan");
  return (<><h1>Sirkulasi — Pinjam &amp; Kembali</h1><ConfigBanner />
    {state === "login" && <div className="card"><p>Silakan <Link href="/login">masuk</Link> dulu untuk mengelola sirkulasi.</p></div>}
    {state !== "login" && (<>
    <div className="card"><form onSubmit={submit} style={{ display: "grid", gap: 12, maxWidth: 480 }}>
      <label>Kode buku (BK-xxxx)
        <input name="book" required placeholder="BK-0001" value={bookCode} onChange={(e) => setBookCode(e.target.value)} />
      </label>
      <p style={{ marginTop: -8 }}><button type="button" className="secondary" onClick={() => startScan("book")}>📷 Pindai QR buku</button></p>
      <label>Cari siswa (nama atau kode AG-xxxx)
        <input
          placeholder="Ketik nama siswa…"
          value={memberQuery}
          onChange={(e) => { setMemberQuery(e.target.value); setShowSuggestions(true); }}
          onFocus={() => setShowSuggestions(true)}
          autoComplete="off"
        />
      </label>
      {showSuggestions && suggestions.length > 0 && (
        <ul style={{ listStyle: "none", margin: "-8px 0 0", padding: 0, border: "1px solid #ccc", borderRadius: 8 }}>
          {suggestions.map((m) => (
            <li key={m.id}>
              <button type="button" style={{ width: "100%", textAlign: "left", background: "none", border: "none", padding: "10px 12px", cursor: "pointer" }}
                onClick={() => { setMemberCode(m.member_code); setMemberQuery(`${m.full_name} (${m.member_code})`); setShowSuggestions(false); }}>
                {m.full_name} · {m.member_code}{m.class_name ? ` · Kelas ${m.class_name}` : ""}
              </button>
            </li>
          ))}
        </ul>
      )}
      {showSuggestions && q.length > 0 && suggestions.length === 0 && <p className="muted" style={{ marginTop: -8 }}>Tidak ditemukan — periksa ejaan atau ketik kode AG-xxxx langsung di bawah.</p>}
      <label>Kode anggota (AG-xxxx)
        <input name="member" required placeholder="AG-0001" value={memberCode} onChange={(e) => setMemberCode(e.target.value)} />
      </label>
      <p style={{ marginTop: -8 }}><button type="button" className="secondary" onClick={() => startScan("member")}>📷 Pindai kartu anggota</button></p>
      {/* Video selalu terpasang (disembunyikan saat tidak memindai) agar
          ref-nya sudah ada saat kamera mulai — kalau tidak, stream bisa
          berhenti sebelum pemindaian sempat berjalan. */}
      <video ref={videoRef} style={{ width: "100%", maxWidth: 480, display: scanTarget ? "block" : "none" }} playsInline muted />
      {scanTarget && <p><button type="button" className="secondary" onClick={stopScan}>Batalkan pemindaian</button></p>}
      {scanMsg && <p>{scanMsg}</p>}
      <label>Aksi <select name="action"><option value="borrow">Pinjam (jatuh tempo 14 hari)</option><option value="return">Kembalikan</option></select></label>
      <button type="submit">Simpan</button>{msg && <p>{msg}</p>}
    </form><p className="muted">Di server, POST /api/loans hanya mengizinkan admin &amp; pustakawan, memeriksa school_id yang sama, dan menolak bila stok tersedia = 0. Pengembalian terlambat dicatat sebagai “terlambat”. Siswa tidak perlu login saat admin mencatat pinjaman — riwayat itu otomatis muncul di akun siswa (Untukku / Profil) karena API pinjaman untuk siswa difilter ke miliknya sendiri. Bila kamera tidak tersedia atau tidak membaca QR, ketik kode BK-xxxx / AG-xxxx secara manual.</p></div>
    <div className="card"><h2>Peminjaman aktif &amp; terlambat</h2>
      {state === "loading" && <p>Memuat peminjaman…</p>}
      {state === "error" && <p>Gagal memuat peminjaman. Coba muat ulang halaman.</p>}
      {state === "ready" && (active.length === 0
        ? <p>Belum ada peminjaman aktif. Peminjaman yang dicatat lewat form di atas akan muncul di sini.</p>
        : <table><thead><tr><th>Buku</th><th>Anggota</th><th>Jatuh tempo</th><th>Status</th></tr></thead>
          <tbody>{active.map((l) => <tr key={l.id}><td>{l.books?.title ?? l.book_title ?? "—"}</td><td>{l.profiles?.full_name ?? l.member_name ?? "—"}</td><td>{l.due_at}</td><td>{l.status}</td></tr>)}</tbody></table>)}
    </div>
    </>)}
  </>);
}
