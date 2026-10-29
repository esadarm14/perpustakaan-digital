// Sampul generik Material 3 untuk buku tanpa sampul: pola warna M3 yang
// dipilih dari hash judul, plus inisial judul. Tanpa gambar per buku.
const PALETTES = [
  { bg: "var(--md-sys-color-primary-container)", fg: "var(--md-sys-color-on-primary-container)" },
  { bg: "var(--md-sys-color-secondary-container)", fg: "var(--md-sys-color-on-secondary-container)" },
  { bg: "var(--md-sys-color-tertiary-container)", fg: "var(--md-sys-color-on-tertiary-container)" },
  { bg: "#dceeff", fg: "#0a2a4a" },
  { bg: "#bfd9ff", fg: "#041e49" },
];

export default function BookCover({ title }: { title: string }) {
  const words = title.trim().split(/\s+/).filter(Boolean);
  const initials = (words.slice(0, 2).map((w) => w[0]).join("") || "?").toUpperCase();
  let hash = 0;
  for (let i = 0; i < title.length; i++) hash = (hash * 31 + title.charCodeAt(i)) % 997;
  const p = PALETTES[Math.abs(hash) % PALETTES.length];
  return (
    <div className="book-cover" style={{ background: p.bg, color: p.fg }} aria-hidden="true">
      <span className="book-cover-initials">{initials}</span>
      <span className="book-cover-spine" />
    </div>
  );
}
