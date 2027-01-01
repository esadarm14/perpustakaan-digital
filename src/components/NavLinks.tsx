"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./Icon";

export type NavItem = { label: string; href: string; icon: string };

function useIsActive() {
  const pathname = usePathname();
  return (href: string) => pathname === href || (href !== "/" && pathname.startsWith(href + "/"));
}

// Menu di sisi kiri (tablet & desktop). Di layar sedang hanya ikonnya yang
// tampak; title memberi nama menu saat kursor diarahkan.
export function SideNavLinks({ items }: { items: NavItem[] }) {
  const isActive = useIsActive();
  return (<>
    {items.map((item) => (
      <Link key={item.href} href={item.href} className="side-link" title={item.label} aria-current={isActive(item.href) ? "page" : undefined}>
        <Icon name={item.icon} size={24} /><span className="side-text">{item.label}</span>
      </Link>
    ))}
  </>);
}

// Menu bawah (HP).
export function BottomNavLinks({ items }: { items: NavItem[] }) {
  const isActive = useIsActive();
  return (
    <nav className="bottom-nav" aria-label="Navigasi utama">
      <ul>
        {items.map((item) => (
          <li key={item.href}>
            <Link href={item.href} aria-current={isActive(item.href) ? "page" : undefined}>
              <Icon name={item.icon} size={24} /><span>{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
