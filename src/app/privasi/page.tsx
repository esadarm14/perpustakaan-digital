// Halaman publik (tanpa login): Kebijakan Privasi Perpustakaan Digital.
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
      "• Data akun login: bagi pengguna yang masuk dengan Google, kami menerima alamat email dan nama profil dasar dari Google untuk autentikasi. Pengunjung yang tidak terdaftar sebagai siswa atau pengelola masuk sebagai tamu: email dan nama itu disimpan sebagai akun login, tanpa profil anggota, dan tamu hanya dapat melihat katalog buku.",
    ],
  },
  {
    h: "3. Tujuan penggunaan data",
    body: [
      "Data digunakan untuk mengelola koleksi dan sirkulasi buku perpustakaan sekolah; menerbitkan kartu anggota; mencatat dan menampilkan riwayat peminjaman; menyusun statistik dan rekomendasi buku; serta mengelola akun siswa, pustakawan, dan admin. Data tidak digunakan untuk tujuan komersial.",
    ],
  },
  {
    h: "4. Penyimpanan dan keamanan data",
    body: [
      "Data aplikasi disimpan menggunakan Supabase, sedangkan aplikasi di-hosting pada Vercel. Pengelola menerapkan pembatasan akses berdasarkan peran dan sekolah; siswa hanya dapat melihat data dan riwayatnya sendiri, sedangkan pustakawan/admin mengakses data sesuai tugasnya. Kata sandi tidak disimpan dalam bentuk yang dapat dibaca.",
    ],
  },
  {
    h: "5. Lama penyimpanan data",
    body: [
      "Data profil anggota disimpan selama keanggotaan aktif. Setelah keanggotaan berakhir atau akun dinonaktifkan, data profil pribadi akan dihapus atau dianonimkan paling lambat 12 bulan kemudian, kecuali data tertentu masih perlu disimpan untuk pinjaman yang belum selesai atau kewajiban pencatatan sekolah.",
      "Riwayat pinjaman yang sudah selesai disimpan selama 2 tahun sejak buku dikembalikan, lalu dihapus atau dianonimkan. Untuk pinjaman yang belum selesai, masa penyimpanan dihitung setelah pengembalian atau penyelesaiannya dicatat.",
      "Lama penyimpanan salinan cadangan (backup) Supabase/Vercel belum dikonfirmasi. Karena itu, kebijakan ini tidak menetapkan jangka waktu penghapusan dari backup; pengelola perlu memastikan pengaturan dan ketentuan penyedia layanan sebelum menjanjikan penghapusan dari salinan cadangan.",
    ],
  },
  {
    h: "6. Permintaan akses, perbaikan, atau penghapusan",
    body: [
      "Siswa atau orang tua/wali dapat menyampaikan permintaan melihat, memperbaiki, menonaktifkan, atau menghapus data kepada pustakawan/admin UPT SD Negeri Gunung Gede 03. Sertakan kode anggota (AG-xxxx), jenis permintaan, dan informasi yang membantu pengelola menemukan data. Pustakawan/admin akan memverifikasi identitas pemohon sebelum menindaklanjuti.",
      "Permintaan penghapusan ditinjau oleh pengelola sekolah. Data yang masih diperlukan untuk menutup pinjaman aktif atau memenuhi pencatatan sekolah dapat dipertahankan selama kebutuhan tersebut berlangsung; pengelola akan menghapus atau menganonimkan data yang tidak lagi diperlukan. Aplikasi saat ini tidak menyediakan tombol penghapusan mandiri; permintaan diproses secara manual oleh pengelola sekolah.",
    ],
  },
  {
    h: "7. Login dengan Google dan pemulihan kata sandi",
    body: [
      "Saat Anda memilih “Masuk dengan Google”, Google meminta persetujuan untuk membagikan alamat email dan nama profil dasar kepada aplikasi. Informasi tersebut digunakan untuk autentikasi, menampilkan nama Anda, dan, bagi siswa, menghubungkan akun ke data yang sudah terdaftar; aplikasi tidak meminta akses ke email, kontak, atau data Google lain.",
      "Akun yang masuk hanya dengan username dan memakai alamat email sintetis tidak memiliki inbox untuk menerima tautan pemulihan. Jika lupa kata sandi, hubungi administrator sekolah; administrator akan memverifikasi identitas sebelum meresetnya. Pemulihan melalui email hanya berlaku bila akun memiliki alamat email yang benar-benar dapat diakses pengguna.",
    ],
  },
  {
    h: "8. Penyedia layanan",
    body: [
      "Supabase dan Vercel menyediakan infrastruktur yang menjalankan aplikasi dan memproses data sesuai fungsi layanan masing-masing. Pengelola sekolah tidak menjual atau menyewakan data pengguna, dan tidak menggunakannya untuk pemasaran.",
    ],
  },
  {
    h: "9. Data anak",
    body: [
      "Sebagian besar pengguna aplikasi ini adalah siswa sekolah dasar. Data siswa dikelola untuk keperluan layanan perpustakaan sekolah. Orang tua/wali dapat menyampaikan pertanyaan atau permintaan terkait data anak kepada pustakawan/admin sekolah melalui prosedur pada bagian 6.",
    ],
  },
  {
    h: "10. Perubahan kebijakan",
    body: [
      "Kebijakan ini dapat diperbarui mengikuti perubahan layanan atau keputusan pengelola sekolah. Versi terbaru selalu tersedia di halaman ini.",
    ],
  },
  {
    h: "11. Kontak",
    body: [
      "Untuk pertanyaan mengenai kebijakan privasi atau data Anda, hubungi pustakawan atau admin sekolah UPT SD Negeri Gunung Gede 03. Sampaikan kode anggota agar pengelola dapat memeriksa data yang dimaksud.",
    ],
  },
];

export default function Privasi() {
  return (
    <>
      <h1>Kebijakan Privasi</h1>
      <p className="muted">Perpustakaan Digital — UPT SD Negeri Gunung Gede 03 · Berlaku sejak Oktober 2026</p>
      <div className="card">
        {SECTIONS.map((section) => (
          <section key={section.h} style={{ marginBottom: 20 }}>
            <h2 style={{ fontSize: 18 }}>{section.h}</h2>
            {section.body.map((paragraph, index) => (
              <p key={index} style={{ whiteSpace: "pre-line" }}>{paragraph}</p>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
