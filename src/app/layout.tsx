import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Pixelify_Sans } from "next/font/google";
import "./globals.css";
import Nav from "@/components/Nav";

// Huruf karya desainer Indonesia; bobot tebal untuk judul ekspresif.
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-jakarta", display: "swap" });
// Huruf piksel (lisensi OFL) untuk judul tema "Dunia Blok".
const pixelify = Pixelify_Sans({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-pixel", display: "swap" });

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
    <html lang="id" className={`${jakarta.variable} ${pixelify.variable}`} data-theme={TEMA} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var a=localStorage.getItem('appearance');var d=a==='dark'||(!a&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d){document.documentElement.classList.add('dark');}}catch(e){}})();`,
          }}
        />
      </head>
      <body>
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
