"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeToggle from "./ThemeToggle";
import Icon from "./Icon";

export type NavItem = { label: string; href: string; icon: string };

export default function BottomNav({ primary, secondary }: { primary: NavItem[]; secondary: NavItem[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => pathname === href || (href !== "/" && pathname.startsWith(href + "/"));
  const moreActive = secondary.some((i) => isActive(i.href));

  return (
    <>
      <nav className="bottom-nav" aria-label="Navigasi utama">
        <ul className="bottom-nav-list">
          {primary.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className={`bottom-nav-item${isActive(item.href) ? " active" : ""}`} aria-current={isActive(item.href) ? "page" : undefined}>
                <span className="bottom-nav-icon"><Icon name={item.icon} /></span>
                <span className="bottom-nav-label">{item.label}</span>
              </Link>
            </li>
          ))}
          {secondary.length > 0 && (
            <li>
              <button type="button" className={`bottom-nav-button${moreActive ? " active" : ""}`} aria-expanded={open} onClick={() => setOpen(!open)}>
                <span className="bottom-nav-icon"><Icon name="lainnya" /></span>
                <span className="bottom-nav-label">Lainnya</span>
              </button>
            </li>
          )}
        </ul>
      </nav>
      {open && (
        <>
          <button type="button" className="more-scrim" aria-label="Tutup menu Lainnya" onClick={() => setOpen(false)} />
          <div className="more-sheet" role="menu">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "4px 8px 12px" }}>
              <p className="muted" style={{ margin: 0, fontWeight: 600 }}>Menu lainnya</p>
              <ThemeToggle />
            </div>
            {secondary.map((item) => (
              <Link key={item.href} href={item.href} onClick={() => setOpen(false)} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <Icon name={item.icon} />
                <span>{item.label}</span>
              </Link>
            ))}
          </div>
        </>
      )}
    </>
  );
}
