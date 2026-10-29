"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { NavItem } from "./BottomNav";

// Dropdown "Lainnya" untuk navigasi desktop (≥1024px). Sengaja tidak
// mengandalkan hover: dibuka lewat klik/ketuk, ditutup lewat tombol Esc,
// klik di luar menu, atau setelah memilih tautan. Fokus dikembalikan ke
// tombol saat ditutup dengan Esc agar tetap ramah keyboard.
export default function DesktopMoreMenu({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); btnRef.current?.focus(); }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open ]);

  if (items.length === 0) return null;
  return (
    <div className="more-menu" ref={wrapRef}>
      <button
        type="button"
        ref={btnRef}
        className="more-menu-button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        Lainnya
        <svg className={`more-menu-caret${open ? " open" : ""}`} width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div className="more-menu-list" role="menu" aria-label="Menu lainnya">
          {items.map((item) => (
            <Link key={item.href} href={item.href} role="menuitem" className="more-menu-item" onClick={() => setOpen(false)}>
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
