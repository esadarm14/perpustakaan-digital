"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavItem } from "./BottomNav";

// Tautan navigasi desktop dengan penanda halaman aktif.
export default function DesktopNavLinks({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || (href !== "/" && pathname.startsWith(href + "/"));
  return (<>
    {items.map((item) => (
      <Link key={item.href} href={item.href} aria-current={isActive(item.href) ? "page" : undefined}>
        {item.label}
      </Link>
    ))}
  </>);
}
