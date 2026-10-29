/** @type {import('next').NextConfig} */
const nextConfig = {
  // Sengaja tidak memakai env secret di sini. Semua kredensial Supabase
  // hanya dibaca saat runtime dari environment variable (lihat .env.example).
  images: { remotePatterns: [{ protocol: "https", hostname: "covers.openlibrary.org" }] },
};
export default nextConfig;
