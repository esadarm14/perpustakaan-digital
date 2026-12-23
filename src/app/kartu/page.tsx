"use client";
import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import QRCodeLib from "qrcode";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import { PixelMark } from "@/components/LogoPixel";

type MemberRow = { id: string; member_code: string; full_name: string; role: string; class_name?: string | null; nisn?: string | null; username?: string | null; card_valid_until?: string | null };
type Gaya = "blok" | "polos";

// Halaman cetak kartu anggota (siswa).
// - Dua gaya kartu:
//   * "blok" (bawaan): gaya Dunia Blok milik aplikasi ini — langit
//     berpiksel, awan kotak, tanah berumput di bawah, huruf piksel.
//     Desain ini ORIGINAL, tidak memakai logo, karakter, tekstur, atau
//     nama dagang gim mana pun.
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
  useEffect(() => { QRCodeLib.toString(code, { type: "svg", margin: 1, color: { dark: "#1b1b1f", light: "#ffffff" } }).then(setSvg).catch(() => setSvg("")); }, [code]);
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

// Ubin rumput kecil (8×8 piksel) sebagai hiasan pojok kartu.
const BLOK_RUMPUT = [
  "GGGGGGGG",
  "GgGGGgGG",
  "gDgGgDgG",
  "DDDgDDgD",
  "DdDDDDdD",
  "DDDdDDDD",
  "DdDDDdDD",
  "DDDDDDDD",
];
const WARNA_BLOK: Record<string, string> = { G: "#5bbf3a", g: "#3f9a2a", D: "#8a5a32", d: "#6b4426" };
function UbinRumput({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 8 8" shapeRendering="crispEdges" aria-hidden="true">
      {BLOK_RUMPUT.flatMap((row, y) => row.split("").map((ch, x) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={WARNA_BLOK[ch]} />
      )))}
    </svg>
  );
}

function KartuBlok({ m, schoolName }: { m: MemberRow; schoolName: string | null }) {
  const berlaku = formatTanggalID(m.card_valid_until);
  const nisn = m.nisn || "—";
  return (
    <div className="kartu kartu-blok">
      <span className="awan awan-1" aria-hidden="true" />
      <span className="awan awan-2" aria-hidden="true" />
      <div className="kartu-head">
        <span className="kartu-mark"><PixelMark size={40} /></span>
        <div>
          <div className="judul">KARTU ANGGOTA</div>
          <div className="sekolah">{schoolName ?? "Nama sekolah belum diatur"}</div>
        </div>
      </div>
      <div className="kartu-body">
        <MemberQR code={m.member_code} />
        <div className="panel">
          <div className="nama">{m.full_name}</div>
          <div className="label">NISN</div>
          <div className="nisn">{nisn}</div>
          {m.member_code !== m.nisn && <div className="baris">Kode: {m.member_code}</div>}
          <div className="berlaku">{berlaku ? `Berlaku s.d. ${berlaku}` : "Berlaku: —"}</div>
        </div>
      </div>
      <div className="tanah" aria-hidden="true"><UbinRumput className="ubin" /></div>
    </div>
  );
}

function KartuPolos({ m, schoolName }: { m: MemberRow; schoolName: string | null }) {
  const berlaku = formatTanggalID(m.card_valid_until);
  return (
    <div className="kartu kartu-polos">
      <div className="kartu-head">
        <PixelMark size={40} className="kartu-mark-polos" />
        <div className="sekolah">{schoolName ?? "Nama sekolah belum diatur"}</div>
      </div>
      <div className="kartu-body">
        <MemberQR code={m.member_code} />
        <div>
          <div className="nama">{m.full_name}</div>
          <div className="baris">NISN: {m.nisn || "—"}</div>
          {m.member_code !== m.nisn && <div className="baris">Kode: {m.member_code}</div>}
          <div className="berlaku">{berlaku ? `Berlaku s.d. ${berlaku}` : "Berlaku: —"}</div>
        </div>
      </div>
    </div>
  );
}

const CSS = `
  .kartu-grid { display: grid; grid-template-columns: repeat(auto-fill, 86mm); gap: 6mm; }
  .kartu { position: relative; width: 85.6mm; height: 54mm; box-sizing: border-box; overflow: hidden; break-inside: avoid;
    -webkit-print-color-adjust: exact; print-color-adjust: exact; color: #1b1b1f; }
  .kartu-qr { width: 22mm; height: 22mm; flex: none; background: #fff; display: grid; place-items: center; }
  .kartu-qr svg { width: 100%; height: 100%; display: block; }

  /* --- Gaya Dunia Blok --- */
  .kartu-blok { border: 0.7mm solid #1b1b1f; border-radius: 1.2mm; padding: 2.6mm 3.2mm 0;
    background: linear-gradient(#5aa9f0 0 34%, #6fb6f3 34% 58%, #86c3f5 58% 100%);
    box-shadow: inset 0 0 0 0.5mm rgba(255,255,255,.35); display: flex; flex-direction: column; gap: 1.8mm; }
  .kartu-blok .awan { position: absolute; background: #fff; height: 1.6mm; box-shadow: 1.6mm -1.6mm 0 #fff, 3.2mm -1.6mm 0 #fff, 3.2mm 0 0 #fff, 4.8mm 0 0 #fff; width: 1.6mm; opacity: .9; }
  .kartu-blok .awan-1 { top: 4.2mm; right: 14mm; }
  .kartu-blok .awan-2 { top: 8.6mm; right: 4mm; transform: scale(.75); }
  .kartu-blok .kartu-head { position: relative; display: flex; align-items: center; gap: 2mm; }
  .kartu-blok .kartu-mark { display: grid; place-items: center; width: 7.5mm; height: 7.5mm; background: #fff8e6; border: 0.5mm solid #1b1b1f; box-shadow: 0.6mm 0.6mm 0 #1b1b1f; }
  .kartu-blok .kartu-mark svg { width: 6mm; height: auto; }
  .kartu-blok .judul { font-family: "Pixelify Sans Variable", "Pixelify Sans", monospace; font-weight: 700; font-size: 12px; letter-spacing: .06em; color: #fff;
    text-shadow: 0.35mm 0 0 #1b1b1f, -0.35mm 0 0 #1b1b1f, 0 0.35mm 0 #1b1b1f, 0 -0.35mm 0 #1b1b1f, 0.6mm 0.6mm 0 #1b1b1f; line-height: 1.1; }
  .kartu-blok .sekolah { font-size: 7.5px; font-weight: 800; color: #10335c; text-transform: uppercase; letter-spacing: .04em; }
  .kartu-blok .kartu-body { position: relative; display: flex; gap: 2.6mm; align-items: stretch; }
  .kartu-blok .kartu-qr { width: 25mm; height: 25mm; border: 0.5mm solid #1b1b1f; box-shadow: 0.7mm 0.7mm 0 #1b1b1f; padding: 0.6mm; box-sizing: border-box; }
  .kartu-blok .panel { flex: 1; min-width: 0; background: #fff8e6; border: 0.5mm solid #1b1b1f; box-shadow: 0.7mm 0.7mm 0 #1b1b1f; padding: 1.4mm 2mm; display: flex; flex-direction: column; justify-content: center; }
  .kartu-blok .nama { font-size: 10.5px; font-weight: 800; line-height: 1.15; text-transform: uppercase; overflow-wrap: anywhere; }
  .kartu-blok .label { margin-top: 1mm; font-size: 6.5px; font-weight: 800; color: #3f9a2a; letter-spacing: .12em; }
  .kartu-blok .nisn { font-family: "Pixelify Sans Variable", "Pixelify Sans", monospace; font-weight: 700; font-size: 14px; letter-spacing: .05em; line-height: 1; }
  .kartu-blok .baris { font-size: 7.5px; margin-top: .6mm; }
  .kartu-blok .berlaku { margin-top: 1mm; font-size: 7px; font-weight: 800; color: #8a5a32; }
  .kartu-blok .tanah { position: absolute; left: 0; right: 0; bottom: 0; height: 5.2mm;
    background:
      linear-gradient(#5bbf3a 0 1.4mm, #3f9a2a 1.4mm 2mm, transparent 2mm),
      repeating-linear-gradient(90deg, #8a5a32 0 2mm, #7a4e2b 2mm 4mm, #8a5a32 4mm 5mm, #6b4426 5mm 6mm);
    border-top: 0.5mm solid #1b1b1f; }
  .kartu-blok .tanah::before { content: ""; position: absolute; top: -1.1mm; left: 0; right: 0; height: 1.1mm;
    background: repeating-linear-gradient(90deg, transparent 0 3mm, #5bbf3a 3mm 4.2mm, transparent 4.2mm 7mm, #3f9a2a 7mm 8mm, transparent 8mm 11mm); }
  .kartu-blok .ubin { position: absolute; right: 2.4mm; bottom: 1.1mm; width: 5mm; height: 5mm; border: 0.4mm solid #1b1b1f; }

  /* --- Gaya Sederhana --- */
  .kartu-polos { border: 1.5px solid #0B57D0; border-radius: 3mm; padding: 3mm 4mm; background: #fff; display: flex; flex-direction: column; justify-content: center; gap: 2mm; }
  .kartu-polos .kartu-head { display: flex; align-items: center; gap: 2mm; }
  .kartu-polos .kartu-mark-polos { height: 5.5mm; width: auto; }
  .kartu-polos .kartu-body { display: flex; gap: 4mm; align-items: center; }
  .kartu-polos .nama { font-size: 13px; font-weight: 700; line-height: 1.2; }
  .kartu-polos .sekolah { font-size: 10px; font-weight: 700; color: #0B57D0; text-transform: uppercase; }
  .kartu-polos .baris { font-size: 11px; line-height: 1.35; }
  .kartu-polos .berlaku { font-size: 11px; font-weight: 700; color: #0B57D0; }

  .gaya-pilih { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin: 8px 0 16px; }
  @media print {
    @page { margin: 8mm; }
    header, nav, footer, .no-print { display: none !important; }
    /* Latar halaman (tema gelap / langit berbintang) tidak ikut tercetak;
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
  const [gaya, setGaya] = useState<Gaya>(params.get("gaya") === "polos" ? "polos" : "blok");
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
        <label><input type="radio" name="gaya" checked={gaya === "blok"} onChange={() => setGaya("blok")} /> Dunia Blok (berwarna)</label>
        <label><input type="radio" name="gaya" checked={gaya === "polos"} onChange={() => setGaya("polos")} /> Sederhana (hemat tinta)</label>
      </div>
      <p><button type="button" onClick={() => window.print()}>🖨️ Cetak {cards.length > 0 ? `${cards.length} kartu` : "kartu"}</button></p>
      {gaya === "blok" && <p className="field-hint">Agar warna latar ikut tercetak, centang <strong>Grafik latar belakang</strong> (Background graphics) di pengaturan cetak browser bila pilihannya muncul.</p>}
      {note && <p>{note}</p>}
    </div>
    {state === "loading" && <p>Memuat kartu…</p>}
    {state === "login" && <div className="card"><p>Silakan <Link href="/login">masuk</Link> dulu.</p></div>}
    {state === "error" && <p>Gagal memuat kartu. Coba muat ulang halaman.</p>}
    {state === "ready" && cards.length === 0 && <p>Tidak ada kartu untuk pilihan ini.</p>}
    {state === "ready" && cards.length > 0 && (
      <div className="kartu-grid">
        {cards.map((m) => gaya === "blok"
          ? <KartuBlok key={m.id} m={m} schoolName={schoolName} />
          : <KartuPolos key={m.id} m={m} schoolName={schoolName} />)}
      </div>
    )}
  </>);
}

export default function Kartu() {
  return (<Suspense fallback={<p>Memuat kartu…</p>}><KartuInner /></Suspense>);
}
