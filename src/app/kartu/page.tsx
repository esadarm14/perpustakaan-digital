"use client";
import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import QRCodeLib from "qrcode";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";

type MemberRow = { id: string; member_code: string; full_name: string; role: string; class_name?: string | null; nisn?: string | null; username?: string | null; card_valid_until?: string | null };
type Gaya = "resmi" | "polos";

// Halaman cetak kartu anggota (siswa).
// - Dua gaya kartu:
//   * "resmi" (bawaan): kepala kartu biru tua dengan logo dan nama sekolah.
//   * "polos": kartu putih sederhana, hemat tinta.
// - Format barcode: QR (pustaka `qrcode`), karena kamera HP lewat
//   BarcodeDetector paling andal membaca QR. QR berisi kode anggota saja;
//   memindainya di Peminjaman langsung mengisi anggota.
// - Isi kartu HANYA: nama lengkap, NISN, nama sekolah (dari tabel schools
//   lewat /api/me, bukan hardcode), kode anggota bila berbeda dari NISN,
//   masa berlaku kartu, dan QR. TIDAK ADA kelas, tanggal lahir, nama
//   orang tua, username, atau kata sandi di kartu.
// - Masa berlaku: "Berlaku s.d. 31 Desember 2032" bila terisi; bila null
//   tampil "Berlaku: —". Kartu kedaluwarsa menolak peminjaman buku baru
//   (ditegakkan di server).
// - Cetak: window.print; @media print menyembunyikan navigasi dan tombol,
//   dan print-color-adjust: exact agar warna latar ikut tercetak. Ukuran
//   kartu = kartu pelajar (85,6 × 54 mm).
// - Akses: staf bisa mencetak per siswa, per kelas, atau semua siswa;
//   siswa hanya kartunya sendiri.
function MemberQR({ code }: { code: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => { QRCodeLib.toString(code, { type: "svg", margin: 1, color: { dark: "#000000", light: "#ffffff" } }).then(setSvg).catch(() => setSvg("")); }, [code]);
  return svg
    ? <div className="kartu-qr" dangerouslySetInnerHTML={{ __html: svg }} />
    : <div className="kartu-qr"><span className="muted">QR…</span></div>;
}

// Format YYYY-MM-DD -> "31 Desember 2032" (nama bulan Indonesia,
// tanpa bergantung pada locale perangkat).
const BULAN_ID = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
function formatTanggalID(iso: string | null | undefined): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((iso ?? "").slice(0, 10));
  if (!m) return null;
  const bulan = BULAN_ID[parseInt(m[2], 10) - 1];
  if (!bulan) return null;
  return `${parseInt(m[3], 10)} ${bulan} ${m[1]}`;
}

// eslint-disable-next-line @next/next/no-img-element
const Logo = () => <img className="kartu-logo" src="/logo-mark.png" alt="" />;

// Kedua gaya memakai isi yang sama; hanya kepala kartunya yang berbeda.
function KartuAnggota({ m, schoolName, gaya }: { m: MemberRow; schoolName: string | null; gaya: Gaya }) {
  const berlaku = formatTanggalID(m.card_valid_until);
  return (
    <div className={`kartu kartu-${gaya}`}>
      <div className="kartu-head">
        <Logo />
        <div>
          <div className="judul">Kartu Anggota Perpustakaan</div>
          <div className="sekolah">{schoolName ?? "Nama sekolah belum diatur"}</div>
        </div>
      </div>
      <div className="kartu-body">
        <div className="data">
          <div className="nama">{m.full_name}</div>
          <div className="label">NISN</div>
          <div className="nisn">{m.nisn || "—"}</div>
          {m.member_code !== m.nisn && <div className="baris">Kode {m.member_code}</div>}
          <div className="baris">{berlaku ? `Berlaku s.d. ${berlaku}` : "Berlaku: —"}</div>
        </div>
        <MemberQR code={m.member_code} />
      </div>
    </div>
  );
}

const CSS = `
  .kartu-grid { display: grid; grid-template-columns: repeat(auto-fill, 86mm); gap: 6mm; margin-top: 16px; }
  .kartu { width: 85.6mm; height: 54mm; box-sizing: border-box; overflow: hidden; break-inside: avoid;
    display: flex; flex-direction: column; border: 0.3mm solid #0f2350; border-radius: 3mm; background: #fff; color: #0f2350;
    -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .kartu-head { display: flex; align-items: center; gap: 2.5mm; padding: 2.4mm 4mm; }
  .kartu-logo { width: 9mm; height: 9mm; flex: none; }
  .kartu-head .judul { font-size: 11.5px; font-weight: 700; line-height: 1.25; }
  .kartu-head .sekolah { font-size: 9px; line-height: 1.3; }
  .kartu-resmi .kartu-head { background: #0f2350; color: #fff; }
  .kartu-resmi .kartu-logo { background: #fff; border-radius: 1.5mm; padding: 0.8mm; box-sizing: border-box; }
  .kartu-polos .kartu-head { border-bottom: 0.3mm solid #0f2350; }
  .kartu-body { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: space-between; gap: 4mm; padding: 2mm 4mm; }
  .kartu .data { flex: 1; min-width: 0; }
  .kartu .nama { font-size: 13.5px; font-weight: 700; line-height: 1.2; overflow-wrap: anywhere; }
  .kartu .label { margin-top: 2mm; font-size: 8.5px; color: #53617b; }
  .kartu .nisn { font-size: 14px; font-weight: 700; line-height: 1.2; font-variant-numeric: tabular-nums; }
  .kartu .baris { margin-top: 1mm; font-size: 9px; line-height: 1.3; }
  .kartu-qr { width: 27mm; height: 27mm; flex: none; background: #fff; display: grid; place-items: center; }
  .kartu-qr svg { width: 100%; height: 100%; display: block; }

  .gaya-pilih { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin: 8px 0 16px; }
  @media print {
    @page { margin: 8mm; }
    header, nav, footer, .no-print { display: none !important; }
    /* Latar halaman (mode gelap) tidak ikut tercetak;
       hanya kartunya yang berwarna. */
    html, body { background: #fff !important; }
    body::before, body::after { display: none !important; }
    main { padding: 0 !important; margin: 0 !important; background: transparent !important; }
    .kartu-grid { gap: 4mm; }
  }
`;

function KartuInner() {
  const params = useSearchParams();
  const code = params.get("code") ?? "";
  const kelas = params.get("kelas") ?? "";
  const all = params.get("all") === "1";
  const [cards, setCards] = useState<MemberRow[]>([]);
  const [schoolName, setSchoolName] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "login" | "ready" | "error">("loading");
  const [note, setNote] = useState("");
  const [gaya, setGaya] = useState<Gaya>(params.get("gaya") === "polos" ? "polos" : "resmi");
  useEffect(() => {
    (async () => {
      const meRes = await fetch("/api/me");
      if (!meRes.ok) { setState("login"); return; }
      const me = await meRes.json();
      setSchoolName(me.school_name ?? null);
      const res = await fetch("/api/members");
      if (!res.ok) { setState("error"); return; }
      let list: MemberRow[] = ((await res.json()).members ?? []).filter((m: MemberRow) => m.role === "member");
      if (me.role === "member") {
        // Siswa hanya boleh mencetak kartunya sendiri.
        list = list.filter((m) => m.member_code === me.member_code);
        if (code && code !== me.member_code) setNote("Anda hanya bisa mencetak kartu Anda sendiri.");
      } else if (code) {
        list = list.filter((m) => m.member_code === code.toUpperCase());
      } else if (kelas) {
        list = list.filter((m) => (m.class_name ?? "") === kelas);
      } else if (!all) {
        list = [];
        setNote("Pilih siswa, kelas, atau semua kartu dari halaman Anggota.");
      }
      setCards(list);
      setState("ready");
    })().catch(() => setState("error"));
  }, [code, kelas, all]);
  return (<>
    <style>{CSS}</style>
    <h1 className="no-print">Kartu Anggota Perpustakaan</h1>
    <div className="no-print"><ConfigBanner />
      <p className="muted">Kartu berisi nama, NISN, nama sekolah, masa berlaku, dan QR untuk peminjaman. Kelas, tanggal lahir, nama orang tua, dan kata sandi tidak dicetak. Bila halaman ini dibuka tanpa pilihan, kembali ke <Link href="/anggota">Anggota</Link> dan pilih siswa, kelas, atau semua.</p>
      <div className="gaya-pilih" role="radiogroup" aria-label="Gaya kartu">
        <strong>Gaya kartu:</strong>
        <label><input type="radio" name="gaya" checked={gaya === "resmi"} onChange={() => setGaya("resmi")} /> Resmi (berwarna)</label>
        <label><input type="radio" name="gaya" checked={gaya === "polos"} onChange={() => setGaya("polos")} /> Sederhana (hemat tinta)</label>
      </div>
      <p><button type="button" onClick={() => window.print()}>Cetak {cards.length > 0 ? `${cards.length} kartu` : "kartu"}</button></p>
      {gaya === "resmi" && <p className="field-hint">Agar warna latar ikut tercetak, centang <strong>Grafik latar belakang</strong> (Background graphics) di pengaturan cetak browser bila pilihannya muncul.</p>}
      {note && <p>{note}</p>}
    </div>
    {state === "loading" && <p>Memuat kartu…</p>}
    {state === "login" && <div className="card"><p>Silakan <Link href="/login">masuk</Link> dulu.</p></div>}
    {state === "error" && <p>Gagal memuat kartu. Coba muat ulang halaman.</p>}
    {state === "ready" && cards.length === 0 && <p>Tidak ada kartu untuk pilihan ini.</p>}
    {state === "ready" && cards.length > 0 && (
      <div className="kartu-grid">
        {cards.map((m) => <KartuAnggota key={m.id} m={m} schoolName={schoolName} gaya={gaya} />)}
      </div>
    )}
  </>);
}

export default function Kartu() {
  return (<Suspense fallback={<p>Memuat kartu…</p>}><KartuInner /></Suspense>);
}
