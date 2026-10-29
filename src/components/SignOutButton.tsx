"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

// Tombol keluar: sign-out sesi Supabase Auth DULU, baru muat ulang penuh
// ke /login. Muat ulang penuh (bukan router.push) supaya komponen
// navigasi server dirender ulang tanpa sesi lama — sehingga "Ganti akun"
// benar-benar menutup akun lama sebelum masuk akun lain.
export default function SignOutButton({ label = "Keluar", className }: { label?: string; className?: string }) {
  const [busy, setBusy] = useState(false);
  const signOut = async () => {
    setBusy(true);
    try {
      const sb = createClient();
      if (sb) await sb.auth.signOut();
    } finally {
      window.location.href = "/login";
    }
  };
  return (<button type="button" className={className} onClick={signOut} disabled={busy}>{busy ? "Menutup sesi…" : label}</button>);
}
