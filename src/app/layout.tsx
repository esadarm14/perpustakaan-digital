import type { Metadata, Viewport } from "next";
import "./globals.css";
import Nav from "@/components/Nav";
import AuthHashHandler from "@/components/AuthHashHandler";

export const metadata: Metadata = {
  title: "Perpustakaan Digital",
  description: "Katalog, sirkulasi, dan rekomendasi buku sekolah UPT SD Negeri Gunung Gede 03.",
  icons: { icon: "/logo-mark.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>
        <AuthHashHandler />
        <Nav />
        <main>{children}</main>
        <footer className="site-footer">
          <span>Perpustakaan Digital UPT SD Negeri Gunung Gede 03</span>
          <a href="/privasi">Kebijakan Privasi</a>
        </footer>
      </body>
    </html>
  );
}
