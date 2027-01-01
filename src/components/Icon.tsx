// Kumpulan ikon garis (stroke) sederhana yang dipakai di seluruh aplikasi.
export default function Icon({ name, size = 22 }: { name: string; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true, focusable: false };
  switch (name) {
    case "home": return (<svg {...common}><path d="M3 11 12 3l9 8" /><path d="M5 9.5V21h14V9.5" /><path d="M9.5 21v-6h5v6" /></svg>);
    case "katalog": return (<svg {...common}><path d="M5 3h12a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2V3Z" /><path d="M5 3v16" /><path d="M9 7h6M9 11h6" /></svg>);
    case "sirkulasi": return (<svg {...common}><path d="M4 7h16M20 7l-3-3M20 7l-3 3" /><path d="M20 17H4M4 17l3-3M4 17l3 3" /></svg>);
    case "anggota": return (<svg {...common}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.5-3.5 3.5-5.5 6.5-5.5s6 2 6.5 5.5" /><circle cx="17.5" cy="9" r="2.5" /><path d="M16 14.8c2.5.4 4 2 4.5 5.2" /></svg>);
    case "untukku": return (<svg {...common}><path d="M12 2.5 14.9 8.8l6.9.8-5.1 4.7 1.4 6.8L12 17.7 5.9 21.1l1.4-6.8L2.2 9.6l6.9-.8L12 2.5Z" /></svg>);
    case "impor": return (<svg {...common}><path d="M12 15V3M12 3 7 8M12 3l5 5" /><path d="M4 17v3h16v-3" /></svg>);
    case "unduh": return (<svg {...common}><path d="M12 3v12M12 15l-5-5M12 15l5-5" /><path d="M4 17v3h16v-3" /></svg>);
    case "pindai": return (<svg {...common}><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4" /><path d="M8 12h8" /></svg>);
    case "kamera": return (<svg {...common}><path d="M4 8h3l2-3h6l2 3h3v11H4Z" /><circle cx="12" cy="13" r="3.5" /></svg>);
    case "laporan": return (<svg {...common}><path d="M4 20V12M10 20V5M16 20v-8M22 20H2" /></svg>);
    case "pengaturan": return (<svg {...common}><circle cx="12" cy="12" r="3.2" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5 5l2.2 2.2M16.8 16.8 19 19M19 5l-2.2 2.2M7.2 16.8 5 19" /></svg>);
    case "masuk": return (<svg {...common}><path d="M15 3h4v18h-4M10 17l5-5-5-5M15 12H3" /></svg>);
    case "tambah": return (<svg {...common}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.5-3.5 3.5-5.5 6.5-5.5s6 2 6.5 5.5" /><path d="M18 8v6M15 11h6" /></svg>);
    case "plus": return (<svg {...common}><path d="M12 5v14M5 12h14" /></svg>);
    case "aktivitas": return (<svg {...common}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>);
    case "jam": return (<svg {...common}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>);
    case "lainnya": return (<svg {...common} fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>);
    case "cari": return (<svg {...common}><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>);
    case "buku": return (<svg {...common}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5Z" /><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" /></svg>);
    case "rak": return (<svg {...common}><path d="M3 21h18M5 21V4h3v17M10 21V7h3v14M15.5 21l-1-13 3-.5 2 13" /></svg>);
    case "cek": return (<svg {...common}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>);
    case "peringatan": return (<svg {...common}><path d="M12 3 2 20h20Z" /><path d="M12 10v4M12 17.5v.01" /></svg>);
    case "info": return (<svg {...common}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.5v.01" /></svg>);
    case "kilau": return (<svg {...common}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18" /></svg>);
    case "qr": return (<svg {...common}><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3M21 14v.01M17 21h4v-4M14 21v.01" /></svg>);
    case "cetak": return (<svg {...common}><path d="M6 9V3h12v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M6 14h12v7H6Z" /></svg>);
    case "panah-kanan": return (<svg {...common}><path d="M5 12h14M13 6l6 6-6 6" /></svg>);
    case "bagikan": return (<svg {...common}><path d="M12 15V3.5M7.5 7.5 12 3l4.5 4.5" /><path d="M6 11H4.5v10h15V11H18" /></svg>);
    case "panah-kiri": return (<svg {...common}><path d="M19 12H5M11 6l-6 6 6 6" /></svg>);
    case "kembali": return (<svg {...common}><path d="M9 14 4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-3" /></svg>);
    case "kartu": return (<svg {...common}><rect x="2.5" y="5" width="19" height="14" rx="2.5" /><circle cx="8.5" cy="11" r="2" /><path d="M5.5 16c.6-1.6 1.7-2.3 3-2.3s2.4.7 3 2.3M14.5 10h4M14.5 13.5h3" /></svg>);
    case "edit": return (<svg {...common}><path d="M4 20h4L19 9l-4-4L4 16Z" /><path d="m13.5 6.5 4 4" /></svg>);
    case "tutup": return (<svg {...common}><path d="M6 6l12 12M18 6 6 18" /></svg>);
    case "sekolah": return (<svg {...common}><path d="M2 9 12 4l10 5-10 5Z" /><path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5" /></svg>);
    default: return (<svg {...common}><circle cx="12" cy="12" r="8" /></svg>);
  }
}
