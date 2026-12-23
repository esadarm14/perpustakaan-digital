/**
 * Logo DigiLit versi pixel art untuk tema "Dunia Blok": elemen yang sama
 * dengan logo asli (buku terbuka, halaman kanan bergradasi biru→ungu
 * dengan jalur sirkuit, piksel yang beterbangan, tulisan Digi + Lit).
 * Grid yang sama dipakai untuk favicon public/logo-pixel.svg.
 */
export const LOGO_GRID = [
  "..............C.....",
  "................C...",
  "...........C.CC.....",
  "..........R.R.R.....",
  "..WWWWWW..RRRRRRRR..",
  ".NWWWWWWW.RRRRRRRR..",
  ".NWWWWWWWNRcccoRRR..",
  ".NWWWWWWWNRRRRRRRR..",
  ".NGWWWWWWNRccoRRRR..",
  ".NGWWWWWWNRRRRRRRR..",
  ".NGWWWWWWNRcccccoR..",
  ".NGGWWWWWNRRRRRRRR..",
  ".NGGWWWWWNRccoRRRR..",
  ".NGGGWWWWNRRRRRRRR..",
  ".NNNNNNNNNNNNNNNNNN.",
  "..NNNNNNNNNNNNNNNN..",
];

/** Gradasi halaman kanan per baris: biru (atas) → ungu (bawah). */
function pageColor(row: number) {
  const t = Math.min(1, Math.max(0, (row - 3) / 10));
  const mix = (a: number, b: number) => Math.round(a + (b - a) * t);
  return `rgb(${mix(0x2f, 0x8a)},${mix(0x86, 0x5c)},${mix(0xf0, 0xf0)})`;
}

export function logoPixelColor(ch: string, row: number): string | null {
  switch (ch) {
    case "N": return "#0f2350";
    case "W": return "#ffffff";
    case "G": return "#d3dbec";
    case "C": return "#4fd8ff";
    case "c": return "#6fe6ff";
    case "o": return "#d9fbff";
    case "R": return pageColor(row);
    default: return null;
  }
}

export function PixelMark({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size * 0.8} viewBox="0 0 20 16" shapeRendering="crispEdges" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      {LOGO_GRID.flatMap((r, y) => [...r].map((ch, x) => {
        const fill = logoPixelColor(ch, y);
        return fill ? <rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" fill={fill} /> : null;
      }))}
    </svg>
  );
}

export default function LogoPixel({ className }: { className?: string }) {
  return (
    <span className={`pixel-logo${className ? ` ${className}` : ""}`} aria-hidden="true">
      <PixelMark size={44} />
      <span className="pixel-logo-word">
        <span className="pixel-logo-name"><span className="digi">Digi</span><span className="lit">Lit</span></span>
        <span className="pixel-logo-tag">PERPUSTAKAAN DIGITAL</span>
      </span>
    </span>
  );
}
