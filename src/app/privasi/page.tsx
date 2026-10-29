// Halaman publik (tanpa login): Kebijakan Privasi Perpustakaan Digital.
// Dibutuhkan Google sebagai "Application privacy policy link" agar
// aplikasi OAuth Google dapat dipublikasikan. Isinya jujur dan sesuai
// fakta aplikasi: data yang dikumpulkan, tujuan, penyimpanan, login
// Google (scope email + profil untuk autentikasi saja), tidak ada
// pembagian ke pihak ketiga, hak pengguna, dan kontak pengelola
// (tanpa mengarang nama/email/nomor telepon).
export const metadata = {
  title: "Kebijakan Privasi — Perpustakaan Digital",
  description: "Kebijakan privasi aplikasi Perpustakaan Digital UPT SD Negeri Gunung Gede 03.",
};

const SECTIONS: { h: string; body: string[] }[] = [
  {
    h: "1. Tentang aplikasi ini",
    body: [
      "Perpustakaan Digital adalah aplikasi pengelolaan perpustakaan sekolah milik UPT SD Negeri Gunung Gede 03. Aplikasi ini digunakan untuk mendata koleksi buku fisik, mencatat peminjaman dan pengembalian buku, mencetak kartu anggota, serta menampilkan statistik, riwayat, dan rekomendasi buku bagi siswa dan pengelola perpustakaan.",
    ],
  },
  {
    h: "2. Data yang kami kumpulkan",
    body: [
      "Untuk keperluan pengelolaan perpustakaan, aplikasi menyimpan data berikut:",
      "• Data anggota: nama lengkap, kelas, NISN (untuk guru: NIK), tanggal lahir, jenis kelamin, nama orang tua/wali, kode anggota (AG-xxxx), username, dan masa berlaku kartu anggota.",
      "• Data buku: judul, penulis, ISBN, kategori, rak, jumlah eksemplar, penerbit, dan seri.",
      "• Data sirkulasi: riwayat peminjaman dan pengembalian buku, termasuk tanggal pinjam, tanggal jatuh tempo, dan status keterlambatan.",
      "• Data akun login: bagi pengguna yang masuk dengan Google, kami menerima alamat email dan nama profil dari Google semata-mata untuk autentikasi (memastikan Anda adalah pemilik akun tersebut).",
    ],
  },
  {
    h: "3. Tujuan penggunaan data",
    body: [
      "Data digunakan hanya untuk: mengelola koleksi dan sirkulasi buku perpustakaan sekolah; menerbitkan kartu anggota; mencatat dan menampilkan riwayat peminjaman; menyusun statistik dan rekomendasi buku; serta mengelola akun pengguna (siswa, pustakawan, dan admin). Data tidak digunakan untuk tujuan komersial.",
    ],
  },
  {
    h: "4. Penyimpanan dan keamanan data",
    body: [
      "Data disimpan pada layanan basis data Supabase (region Asia Selatan/Mumbai) dan aplikasi di-hosting pada Vercel. Akses ke data dibatasi berdasarkan peran: siswa hanya dapat melihat data, riwayat, dan rekomendasinya sendiri; pustakawan dan admin sekolah dapat mengelola data perpustakaan sesuai tugasnya. Kami menerapkan batasan akses di sisi server dan tidak menyimpan kata sandi dalam bentuk yang dapat dibaca.",
    ],
  },
  {
    h: "5. Login dengan Google",
    body: [
      "Aplikasi menyediakan opsi “Masuk dengan Google”. Saat Anda menggunakannya, Google meminta persetujuan Anda untuk membagikan alamat email dan nama profil dasar kepada aplikasi ini. Informasi tersebut hanya dipakai untuk masuk (autentikasi) dan menautkan sesi Anda ke profil anggota yang sudah terdaftar oleh admin sekolah. Kami tidak mengakses email, kontak, atau data Google Anda yang lain.",
    ],
  },
  {
    h: "6. Pembagian data",
    body: [
      "Kami tidak menjual, menyewakan, atau membagikan data pribadi pengguna kepada pihak ketiga untuk tujuan pemasaran atau tujuan lain di luar pengelolaan perpustakaan sekolah ini. Data hanya diproses oleh layanan infrastruktur yang menjalankan aplikasi (Supabase dan Vercel) sebagaimana dijelaskan di bagian 4.",
    ],
  },
  {
    h: "7. Hak pengguna",
    body: [
      "Siswa dan orang tua/wali berhak melihat data pribadi yang tersimpan, meminta perbaikan data yang tidak tepat, dan meminta penonaktifan akun. Permintaan tersebut dapat disampaikan kepada pustakawan atau admin sekolah, yang akan memprosesnya melalui aplikasi.",
    ],
  },
  {
    h: "8. Data anak",
    body: [
      "Sebagian besar pengguna aplikasi ini adalah siswa sekolah dasar. Data siswa dikelola oleh pihak sekolah selaku pengelola perpustakaan dan hanya digunakan untuk keperluan layanan perpustakaan sebagaimana dijelaskan dalam kebijakan ini.",
    ],
  },
  {
    h: "9. Perubahan kebijakan",
    body: [
      "Kebijakan ini dapat diperbarui mengikuti perkembangan aplikasi. Versi terbaru selalu tersedia di halaman ini.",
    ],
  },
  {
    h: "10. Kontak",
    body: [
      "Untuk pertanyaan mengenai kebijakan privasi atau data Anda di aplikasi ini, hubungi pustakawan atau admin sekolah UPT SD Negeri Gunung Gede 03.",
    ],
  },
];

export default function Privasi() {
  return (
    <>
      <h1>Kebijakan Privasi</h1>
      <p className="muted">Perpustakaan Digital — UPT SD Negeri Gunung Gede 03 · Berlaku sejak Oktober 2026</p>
      <div className="card">
        {SECTIONS.map((s) => (
          <section key={s.h} style={{ marginBottom: 20 }}>
            <h2 style={{ fontSize: 18 }}>{s.h}</h2>
            {s.body.map((p, i) => (
              <p key={i} style={{ whiteSpace: "pre-line" }}>{p}</p>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
