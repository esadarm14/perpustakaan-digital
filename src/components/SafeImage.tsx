"use client";
import { useState } from "react";

// Gambar ilustrasi dengan fallback anggun: bila file gambar belum tersedia
// (mis. belum ter-upload ke repo), elemen img disembunyikan dan latar
// gradasi M3 di baliknya yang tampil — tidak ada ikon gambar rusak.
export default function SafeImage({ src, alt, width, height, priority, className }: {
  src: string; alt: string; width: number; height: number; priority?: boolean; className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
