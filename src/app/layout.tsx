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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1726" },
  ],
};

export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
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
          <span>Perpustakaan Digital UPT SD Negeri Gunung Gede 03</span>
          <a href="/privasi">Kebijakan Privasi</a>
        </footer>
      </body>
    </html>
  );
}
