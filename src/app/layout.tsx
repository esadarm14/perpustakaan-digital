import type { Metadata, Viewport } from "next";
import { Roboto } from "next/font/google";
import "./globals.css";
import Nav from "@/components/Nav";

const roboto = Roboto({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-roboto", display: "swap" });

export const metadata: Metadata = {
  title: "Perpustakaan Digital",
  description: "Katalog, sirkulasi, dan rekomendasi buku sekolah.",
  // Ikon PNG transparan dari mark logo Digilit untuk ukuran tab.
  icons: { icon: "/logo-mark.png" },
};
// viewportFit cover agar padding safe-area (notch / gesture bar) di HP dihormati CSS.
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0b57d0" };
export const dynamic = "force-dynamic";
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="id"><body className={roboto.variable}><Nav /><main>{children}</main>
    <footer className="site-footer">
      <span>Perpustakaan Digital — UPT SD Negeri Gunung Gede 03</span>
      <a href="/privasi">Kebijakan Privasi</a>
    </footer>
  </body></html>);
}
