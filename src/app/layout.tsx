import type { Metadata } from "next";
import "./globals.css";
import Nav from "@/components/Nav";
export const metadata: Metadata = { title: "Perpustakaan Digital", description: "Katalog, sirkulasi, dan rekomendasi buku sekolah." };
export const dynamic = "force-dynamic";
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="id"><body><Nav /><main>{children}</main></body></html>);
}
