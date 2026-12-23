"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import ConfigBanner from "@/components/ConfigBanner";
import { createClient } from "@/lib/supabase/client";
import { requestPasswordRecovery } from "@/lib/auth/password-recovery.mjs";

export default function LupaPassword() {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  // Diarahkan ke sini dari /auth/callback atau /auth/confirm bila tautan
  // reset dari email tidak dapat dipakai.
  const [linkFailed, setLinkFailed] = useState(false);
  useEffect(() => { setLinkFailed(new URLSearchParams(window.location.search).get("gagal") === "1"); }, []);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");
    const form = event.currentTarget;
    const email = String(new FormData(form).get("email") ?? "").trim();
    const supabase = createClient();
    if (!supabase) {
      setMessage("Layanan reset kata sandi belum dikonfigurasi.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await requestPasswordRecovery(supabase.auth, email, window.location.origin);
      if (error) {
        // Pesan aman, tidak mengungkap apakah alamat email terdaftar.
        setMessage("Permintaan belum dapat dikirim. Tunggu sebentar lalu coba lagi, atau hubungi administrator sekolah.");
        return;
      }
      setSubmitted(true);
      setMessage("Jika alamat ini terdaftar dan dapat menerima email, instruksi pemulihan akan dikirim. Periksa juga folder spam.");
      form.reset();
    } catch {
      setMessage("Permintaan belum dapat dikirim. Periksa koneksi lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>Lupa Kata Sandi</h1>
      <ConfigBanner />
      {linkFailed && !submitted && (
        <div className="callout danger" role="alert">
          <p><strong>Tautan reset tidak dapat dipakai.</strong> Tautan di email hanya berlaku sekali dan sebentar. Minta tautan baru di bawah, lalu klik tautan di email terbaru <strong>satu kali saja</strong>. Sebaiknya buka email di browser yang sama dengan tempat Anda meminta tautan.</p>
        </div>
      )}
      <div className="card">
        {submitted ? <p role="status">{message}</p> : (
          <>
            <p className="muted">Masukkan email pemulihan yang terdaftar pada akun Anda. Jika ada, kami akan mengirim tautan untuk membuat kata sandi baru.</p>
            <form onSubmit={submit} style={{ display: "grid", gap: 12, maxWidth: 420 }}>
              <label>Email pemulihan
                <input name="email" type="email" required autoComplete="email" />
              </label>
              <button type="submit" disabled={busy}>{busy ? "Mengirim…" : "Kirim tautan pemulihan"}</button>
              {message && <p role="alert" style={{ color: "#b3261e", fontWeight: 600 }}>{message}</p>}
            </form>
          </>
        )}
        <p className="muted">Akun siswa yang hanya masuk dengan username tidak memiliki email pemulihan. Minta administrator sekolah mereset kata sandi setelah memverifikasi identitas Anda.</p>
        <p><Link href="/login">← Kembali ke halaman masuk</Link></p>
      </div>
    </>
  );
}
