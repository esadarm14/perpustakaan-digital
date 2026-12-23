import type { Metadata, Viewport } from "next";
// Font disimpan di proyek (paket @fontsource, lisensi OFL), bukan diunduh
// dari Google saat build: next/font/google pernah membuat build Vercel
// gagal ketika respons Google Fonts tidak terduga.
import "@fontsource-variable/plus-jakarta-sans/wght.css"; // huruf karya desainer Indonesia
import "@fontsource-variable/pixelify-sans/wght.css"; // huruf piksel untuk tema "Dunia Blok"
import "./globals.css";
import Nav from "@/components/Nav";
import AuthHashHandler from "@/components/AuthHashHandler";

// Tema tampilan: "blok" (Dunia Blok, voxel & pixel) atau "kaca" (Liquid Glass).
const TEMA: "blok" | "kaca" = "blok";

export const metadata: Metadata = {
  title: "Perpustakaan Digital",
  description: "Katalog, sirkulasi, dan rekomendasi buku sekolah — gaya BBGTK JATIM Kemendikdasmen.",
  icons: { icon: TEMA === "blok" ? "/logo-pixel.svg" : "/logo-mark.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef4ff" },
    { media: "(prefers-color-scheme: dark)", color: "#070d17" },
  ],
};

export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" data-theme={TEMA} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var a=localStorage.getItem('appearance');var d=a==='dark'||(!a&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d){document.documentElement.classList.add('dark');}}catch(e){}})();`,
          }}
        />
      </head>
      <body>
        <AuthHashHandler />
        <Nav />
        <main>{children}</main>
        <footer className="site-footer">
          <span>Perpustakaan Digital — UPT SD Negeri Gunung Gede 03</span>
          <a href="/privasi">Kebijakan Privasi</a>
        </footer>
      </body>
    </html>
  );
}
