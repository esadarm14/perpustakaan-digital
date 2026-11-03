/** @type {import('next').NextConfig} */
const nextConfig = {
  // Sengaja tidak memakai env secret di sini. Semua kredensial Supabase
  // hanya dibaca saat runtime dari environment variable (lihat .env.example).
  images: { remotePatterns: [{ protocol: "https", hostname: "covers.openlibrary.org" }] },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
      ],
    }];
  },
};
export default nextConfig;
