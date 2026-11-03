"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeToggle from "./ThemeToggle";

export type NavItem = { label: string; href: string; icon: string };

function Icon({ name }: { name: string }) {
  const common = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (name) {
    case "home": return (<svg {...common}><path d="M3 11 12 3l9 8" /><path d="M5 9.5V21h14V9.5" /><path d="M9.5 21v-6h5v6" /></svg>);
    case "katalog": return (<svg {...common}><path d="M5 3h12a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2V3Z" /><path d="M5 3v16" /><path d="M9 7h6M9 11h6" /></svg>);
    case "sirkulasi": return (<svg {...common}><path d="M4 7h16M20 7l-3-3M20 7l-3 3" /><path d="M20 17H4M4 17l3-3M4 17l3 3" /></svg>);
    case "anggota": return (<svg {...common}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.5-3.5 3.5-5.5 6.5-5.5s6 2 6.5 5.5" /><circle cx="17.5" cy="9" r="2.5" /><path d="M16 14.8c2.5.4 4 2 4.5 5.2" /></svg>);
    case "untukku": return (<svg {...common} fill="currentColor" stroke="none"><path d="M12 2.5 14.9 8.8l6.9.8-5.1 4.7 1.4 6.8L12 17.7 5.9 21.1l1.4-6.8L2.2 9.6l6.9-.8L12 2.5Z" /></svg>);
    case "impor": return (<svg {...common}><path d="M12 15V3M12 3 7 8M12 3l5 5" /><path d="M4 17v3h16v-3" /></svg>);
    case "pindai": return (<svg {...common}><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4" /><path d="M8 12h8" /></svg>);
    case "laporan": return (<svg {...common}><path d="M4 20V12M10 20V5M16 20v-8M22 20H2" /></svg>);
    case "pengaturan": return (<svg {...common}><circle cx="12" cy="12" r="3.2" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5 5l2.2 2.2M16.8 16.8 19 19M19 5l-2.2 2.2M7.2 16.8 5 19" /></svg>);
    case "masuk": return (<svg {...common}><path d="M15 3h4v18h-4M10 17l5-5-5-5M15 12H3" /></svg>);
    case "tambah": return (<svg {...common}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.5-3.5 3.5-5.5 6.5-5.5s6 2 6.5 5.5" /><path d="M18 8v6M15 11h6" /></svg>);
    case "aktivitas": return (<svg {...common}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>);
    case "lainnya": return (<svg {...common} fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>);
    default: return (<svg {...common}><circle cx="12" cy="12" r="8" /></svg>);
  }
}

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
