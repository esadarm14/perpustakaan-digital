"use client";
import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import QRCodeLib from "qrcode";
import Link from "next/link";
import ConfigBanner from "@/components/ConfigBanner";
import { PixelMark } from "@/components/LogoPixel";

type MemberRow = { id: string; member_code: string; full_name: string; role: string; class_name?: string | null; nisn?: string | null; username?: string | null; card_valid_until?: string | null };

// Halaman cetak kartu anggota (siswa).
// - Format barcode yang dipilih: QR (pustaka `qrcode` yang sudah dipakai
//   untuk QR buku), BUKAN barcode 1D. Alasannya: QR sudah terbukti
//   dipakai di aplikasi ini, tidak menambah dependensi baru, dan kamera
//   HP lewat BarcodeDetector paling andal membaca QR dibanding Code128
//   yang dukungannya di browser HP tidak merata. QR kartu mengkodekan
//   kode anggota AG-xxxx saja — memindainya di Sirkulasi (tombol
//   "Pindai kartu anggota") langsung mengisi kode anggota.
// - Isi kartu HANYA: nama lengkap, NISN, username, nama sekolah (dari
//   tabel schools lewat /api/me, bukan hardcode), kode anggota,
//   masa berlaku kartu, dan QR. TIDAK ADA kelas, tanggal lahir,
//   nama orang tua, atau kata sandi di kartu.
// - Masa berlaku: "Berlaku s.d. 31 Desember 2032" bila terisi; bila
//   null, barisnya menampilkan "Berlaku: —". Kartu yang kedaluwarsa
//   menolak peminjaman buku baru (ditegakkan di POST /api/loans).
// - Cetak: tombol memanggil window.print; CSS @media print di bawah
//   menyembunyikan navigasi dan tombol sehingga hanya kartu yang
//   tercetak. Ukuran kartu mendekati kartu pelajar (85,6 × 54 mm).
// - Akses: staf (Admin/Pustakawan) bisa mencetak per siswa, per kelas,
//   atau semua siswa; siswa biasa hanya kartunya sendiri.
function MemberQR({ code }: { code: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => { QRCodeLib.toString(code, { type: "svg", margin: 1 }).then(setSvg).catch(() => setSvg("")); }, [code]);
  return svg
    ? <div dangerouslySetInnerHTML={{ __html: svg }} style={{ width: 96, height: 96 }} />
    : <p className="muted">QR…</p>;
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

function KartuInner() {
  const params = useSearchParams();
  const code = params.get("code") ?? "";
  const kelas = params.get("kelas") ?? "";
  const all = params.get("all") === "1";
  const [cards, setCards] = useState<MemberRow[]>([]);
  const [schoolName, setSchoolName] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "login" | "ready" | "error">("loading");
  const [note, setNote] = useState("");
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
    <style>{`
      .kartu-grid { display: grid; grid-template-columns: repeat(auto-fill, 86mm); gap: 6mm; }
      .kartu { width: 85.6mm; height: 54mm; border: 1.5px solid #0B57D0; border-radius: 3mm; padding: 3mm 4mm; box-sizing: border-box; display: flex; flex-direction: column; justify-content: center; gap: 2mm; background: #fff; break-inside: avoid; }
      .kartu-head { display: flex; align-items: center; gap: 2mm; }
      .kartu-head img { height: 5.5mm; width: auto; }
      .kartu-body { display: flex; gap: 4mm; align-items: center; }
      .kartu .nama { font-size: 14px; font-weight: 700; line-height: 1.2; }
      .kartu .sekolah { font-size: 10px; font-weight: 700; color: #0B57D0; text-transform: uppercase; }
      .kartu .baris { font-size: 11px; line-height: 1.35; }
      .kartu .kode { font-size: 11px; font-weight: 600; }
      .kartu .berlaku { font-size: 11px; font-weight: 700; color: #0B57D0; }
      @media print {
        header, nav, .no-print { display: none !important; }
        main { padding: 0 !important; }
        .kartu-grid { gap: 4mm; }
        .kartu { box-shadow: none; }
      }
    `}</style>
    <h1 className="no-print">Kartu Anggota Perpustakaan</h1>
    <div className="no-print"><ConfigBanner />
      <p className="muted">Kartu berisi nama, NISN, username, nama sekolah, kode anggota, masa berlaku, dan QR kode anggota — tanpa kelas, tanggal lahir, nama orang tua, atau kata sandi. Bila halaman ini dibuka tanpa pilihan, kembali ke <Link href="/anggota">Anggota</Link> dan pilih siswa/kelas/semua.</p>
      <p><button type="button" onClick={() => window.print()}>🖨️ Cetak kartu</button></p>
      {note && <p>{note}</p>}
    </div>
    {state === "loading" && <p>Memuat kartu…</p>}
    {state === "login" && <div className="card"><p>Silakan <Link href="/login">masuk</Link> dulu.</p></div>}
    {state === "error" && <p>Gagal memuat kartu. Coba muat ulang halaman.</p>}
    {state === "ready" && cards.length === 0 && <p>Tidak ada kartu untuk pilihan ini.</p>}
    {state === "ready" && cards.length > 0 && (
      <div className="kartu-grid">
        {cards.map((m) => {
          const berlaku = formatTanggalID(m.card_valid_until);
          return (
          <div className="kartu" key={m.id}>
            <div className="kartu-head">
              {/* Ikon saja agar hemat ruang di kartu kecil; nama sekolah
                  sudah tampil sebagai teks di sampingnya. */}
              <img src="/logo-mark.png" alt="Logo Digilit Perpustakaan Digital" className="ill-tema-kaca" />
              <PixelMark size={40} className="ill-tema-blok kartu-logo-pixel" />
              <div className="sekolah">{schoolName ?? "Nama sekolah belum diatur"}</div>
            </div>
            <div className="kartu-body">
              <MemberQR code={m.member_code} />
              <div>
                <div className="nama">{m.full_name}</div>
                <div className="baris">NISN: {m.nisn || "—"}</div>
                <div className="baris">Username: {m.username || "—"}</div>
                <div className="kode">{m.member_code}</div>
                <div className="berlaku">{berlaku ? `Berlaku s.d. ${berlaku}` : "Berlaku: —"}</div>
              </div>
            </div>
          </div>
          );
        })}
      </div>
    )}
  </>);
}

export default function Kartu() {
  return (<Suspense fallback={<p>Memuat kartu…</p>}><KartuInner /></Suspense>);
}
