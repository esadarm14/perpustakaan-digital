"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

// Tautan email yang dikirim dari DASBOR Supabase (mis. "Send password
// recovery") memakai alur implicit: token sesi ada di bagian # alamat,
// contoh https://situs/#access_token=...&refresh_token=...&type=recovery.
// Klien aplikasi ini memakai alur PKCE sehingga tidak membaca format itu
// sendiri. Komponen ini menangkapnya, memasang sesi, lalu mengarahkan:
//  - type=recovery  -> /ganti-password
//  - jenis lain     -> beranda
//  - tautan galat/kedaluwarsa (#error=...) -> /lupa-password?gagal=1
// Token langsung dihapus dari bilah alamat agar tidak tersimpan di riwayat.
export default function AuthHashHandler() {
  useEffect(() => {
    const hash = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : "";
    if (!hash || !/(^|&)(access_token|error)=/.test(hash)) return;
    const params = new URLSearchParams(hash);
    const clearHash = () => window.history.replaceState(null, "", window.location.pathname + window.location.search);

    if (params.get("error")) {
      clearHash();
      window.location.replace("/lupa-password?gagal=1");
      return;
    }
    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");
    const type = params.get("type");
    clearHash();
    if (!accessToken || !refreshToken) return;
    const sb = createClient();
    if (!sb) return;
    void sb.auth.setSession({ access_token: accessToken, refresh_token: refreshToken }).then(({ error }) => {
      if (error) { window.location.replace("/lupa-password?gagal=1"); return; }
      window.location.replace(type === "recovery" ? "/ganti-password" : "/");
    });
  }, []);
  return null;
}
