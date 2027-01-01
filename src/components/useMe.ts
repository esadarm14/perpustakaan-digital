"use client";
import { useEffect, useState } from "react";
import type { Role } from "@/lib/types";

export type Me = {
  demo?: boolean; role: Role | "guest"; member_code: string | null; full_name: string;
  class_name: string; school_name?: string | null; profile_id?: string | null;
};

// Peran pengguna dari server (/api/me) — hanya untuk menyesuaikan tampilan.
// Hak akses yang sebenarnya tetap ditegakkan di server.
export function useMe() {
  const [me, setMe] = useState<Me | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/me");
        if (res.ok && alive) setMe(await res.json());
      } catch { /* tampil sebagai tamu */ }
      if (alive) setLoaded(true);
    })();
    return () => { alive = false; };
  }, []);
  const isStaff = me?.role === "admin" || me?.role === "librarian";
  return { me, loaded, isStaff, isGuest: me?.role === "guest", isAdmin: me?.role === "admin" };
}
