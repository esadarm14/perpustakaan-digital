/**
 * Ilustrasi tema "Dunia Blok": voxel isometrik dan pixel art buatan
 * sendiri. Hanya meminjam GAYA kotak-kotak ala game sandbox — tanpa
 * karakter, logo, tekstur, atau nama dari game mana pun.
 */
import type { IllustrationName } from "./Illustration";

type Mat = "rumput" | "tanah" | "batu" | "papan" | "daun" | "rak" | "awan" | "bukuMerah" | "bukuBiru" | "bukuKuning" | "rakKosong";
type Cube = [x: number, y: number, z: number, mat: Mat];

const SHADE: Record<Mat, [string, string, string]> = {
  // [atas, kiri, kanan]
  rumput: ["#74d65b", "#8f5f33", "#7a4f29"],
  tanah: ["#a06c3d", "#8f5f33", "#7a4f29"],
  batu: ["#c3c8d2", "#a2a8b5", "#8a909e"],
  papan: ["#d8a066", "#b98048", "#9e6a3a"],
  daun: ["#4cc25e", "#37a34a", "#2c8b3e"],
  rak: ["#d8a066", "#b98048", "#9e6a3a"],
  rakKosong: ["#d8a066", "#b98048", "#9e6a3a"],
  awan: ["#ffffff", "#e7eef8", "#d4deeb"],
  bukuMerah: ["#ff6b5b", "#e2483a", "#fff8ea"],
  bukuBiru: ["#5aa9ff", "#2f82e6", "#fff8ea"],
  bukuKuning: ["#ffd25a", "#f0aa22", "#fff8ea"],
};
const SPINES = ["#ff6b5b", "#5aa9ff", "#ffd25a", "#9b7bff", "#47c98a"];

function Iso({ ox, oy, s, cubes }: { ox: number; oy: number; s: number; cubes: Cube[] }) {
  const a = s * 0.866, b = s * 0.5;
  const P = (X: number, Y: number, Z: number) => `${(ox + (X - Y) * a).toFixed(1)},${(oy + (X + Y) * b - Z * s).toFixed(1)}`;
  const poly = (pts: string[], fill: string, key: string) => <polygon key={key} points={pts.join(" ")} fill={fill} stroke="#1d2333" strokeOpacity="0.55" strokeWidth="1.4" strokeLinejoin="round" />;
  const sorted = [...cubes].sort((p, q) => p[0] + p[1] + p[2] - (q[0] + q[1] + q[2]) || p[2] - q[2]);
  return (
    <g>
      {sorted.map(([x, y, z, m], i) => {
        const [top, left, right] = SHADE[m];
        const k = `${i}`;
        const parts = [
          poly([P(x, y, z + 1), P(x + 1, y, z + 1), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)], top, k + "t"),
          poly([P(x, y + 1, z + 1), P(x + 1, y + 1, z + 1), P(x + 1, y + 1, z), P(x, y + 1, z)], left, k + "l"),
          poly([P(x + 1, y, z + 1), P(x + 1, y + 1, z + 1), P(x + 1, y + 1, z), P(x + 1, y, z)], right, k + "r"),
        ];
        if (m === "rumput") {
          parts.push(<polygon key={k + "gl"} points={[P(x, y + 1, z + 1), P(x + 1, y + 1, z + 1), P(x + 1, y + 1, z + 0.72), P(x, y + 1, z + 0.78)].join(" ")} fill="#5cc049" />);
          parts.push(<polygon key={k + "gr"} points={[P(x + 1, y, z + 1), P(x + 1, y + 1, z + 1), P(x + 1, y + 1, z + 0.76), P(x + 1, y, z + 0.7)].join(" ")} fill="#4fae3f" />);
        }
        if (m === "rak" || m === "rakKosong") {
          // ceruk rak di sisi kiri dan kanan
          parts.push(<polygon key={k + "cl"} points={[P(x + 0.1, y + 1, z + 0.9), P(x + 0.9, y + 1, z + 0.9), P(x + 0.9, y + 1, z + 0.1), P(x + 0.1, y + 1, z + 0.1)].join(" ")} fill="#6b4524" />);
          parts.push(<polygon key={k + "cr"} points={[P(x + 1, y + 0.1, z + 0.9), P(x + 1, y + 0.9, z + 0.9), P(x + 1, y + 0.9, z + 0.1), P(x + 1, y + 0.1, z + 0.1)].join(" ")} fill="#5a3a1f" />);
          if (m === "rak") {
            for (let j = 0; j < 4; j++) {
              const u = 0.14 + j * 0.19, w = 0.15, h = j % 2 ? 0.66 : 0.74;
              parts.push(<polygon key={k + "sl" + j} points={[P(x + u, y + 1, z + 0.12 + h), P(x + u + w, y + 1, z + 0.12 + h), P(x + u + w, y + 1, z + 0.12), P(x + u, y + 1, z + 0.12)].join(" ")} fill={SPINES[(j + x) % 5]} />);
              parts.push(<polygon key={k + "sr" + j} points={[P(x + 1, y + u, z + 0.12 + h), P(x + 1, y + u + w, z + 0.12 + h), P(x + 1, y + u + w, z + 0.12), P(x + 1, y + u, z + 0.12)].join(" ")} fill={SPINES[(j + y + 2) % 5]} opacity="0.85" />);
            }
          }
        }
        if (m.startsWith("buku")) {
          for (let j = 1; j < 4; j++) parts.push(<polygon key={k + "pg" + j} points={[P(x + 1, y + 0.08, z + j * 0.25), P(x + 1, y + 0.92, z + j * 0.25)].join(" ")} fill="none" stroke="#d9cdb2" strokeWidth="1.2" />);
          parts.push(<polygon key={k + "lb"} points={[P(x + 0.2, y + 1, z + 0.62), P(x + 0.8, y + 1, z + 0.62), P(x + 0.8, y + 1, z + 0.48), P(x + 0.2, y + 1, z + 0.48)].join(" ")} fill="#fff" opacity="0.8" />);
        }
        return <g key={k}>{parts}</g>;
      })}
    </g>
  );
}

/** Pixel art dari baris teks; tiap karakter = satu piksel. */
function Pixel({ x, y, px, rows, pal, className }: { x: number; y: number; px: number; rows: string[]; pal: Record<string, string>; className?: string }) {
  return (
    // Kelas animasi di <g> luar: animasi CSS `transform` akan menimpa
    // atribut transform posisi bila dipasang di elemen yang sama.
    <g className={className}>
      <g transform={`translate(${x} ${y}) scale(${px})`} shapeRendering="crispEdges">
        {rows.flatMap((r, i) => [...r].map((c, j) => (pal[c] ? <rect key={`${i}-${j}`} x={j} y={i} width="1.02" height="1.02" fill={pal[c]} /> : null)))}
      </g>
    </g>
  );
}

const KILAU = [".W.", "WYW", ".W."];
const KILAU_PAL = { W: "#ffffff", Y: "#ffd25a" };
const AWAN_PIX = ["..WWWW....", ".WWWWWWWW.", "WWWWWWWWWW", ".SSSSSSSS."];
const AWAN_PAL = { W: "#ffffff", S: "#dbe7f5" };
const MATAHARI = ["YYYY", "YOOY", "YOOY", "YYYY"];
const LUP = [
  "....XXXXX.....",
  "..XXGGGGGXX...",
  ".XGWWGGGGGGX..",
  ".XGWGGGGGGGX..",
  "XGWGGGGGGGGGX.",
  "XGGGGGGGGGGGX.",
  "XGGGGGGGGGGGX.",
  "XGGGGGGGGGGGX.",
  ".XGGGGGGGGGX..",
  ".XGGGGGGGGGX..",
  "..XXGGGGGXXOO.",
  "....XXXXX.OOOO",
  "...........OOO",
  "............O.",
];
const LUP_PAL = { X: "#1d2333", G: "#bfe6ff", W: "#ffffff", O: "#f08a24" };
const KARTU = [
  "XXXXXXXXXXXXXXXXXX",
  "XBBBBBBBBBBBBBBBBX",
  "XBOOOOBBWWWWWWWBBX",
  "XBOSSOBBBBBBBBBBBX",
  "XBOSSOBBWWWWWBBBBX",
  "XBOOOOBBBBBBBBBBBX",
  "XBBBBBBBBBBBBBBBBX",
  "XBWBWWBWBWWBWBBBBX",
  "XBWBWWBWBWWBWBBBBX",
  "XBBBBBBBBBBBBBBBBX",
  "XXXXXXXXXXXXXXXXXX",
];
const KARTU_PAL = { X: "#1d2333", B: "#3a8ee6", O: "#f08a24", S: "#ffe0b8", W: "#ffffff" };
const TANYA = [".XXXXX.", "XX...XX", ".....XX", "....XX.", "...XX..", "...XX..", ".......", "...XX..", "...XX.."];

function Hero() {
  const pulau: Cube[] = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 4; y++) pulau.push([x, y, 0, "rumput"]);
  for (let x = 1; x < 4; x++) for (let y = 0; y < 3; y++) pulau.push([x, y, -1, "tanah"]);
  pulau.push([2, 1, -2, "batu"], [3, 1, -2, "tanah"]);
  pulau.push([1, 0, 1, "rak"], [2, 0, 1, "rak"], [1, 0, 2, "rak"], [2, 0, 2, "rak"], [3, 0, 1, "rak"]);
  pulau.push([4, 0, 1, "papan"], [4, 0, 2, "papan"], [4, 0, 3, "daun"], [3, 0, 3, "daun"], [4, 1, 3, "daun"], [3, 1, 3, "daun"], [4, 0, 4, "daun"]);
  pulau.push([0, 3, 1, "bukuMerah"], [0, 3, 2, "bukuKuning"], [1, 3, 1, "bukuBiru"]);
  return (
    <>
      <Pixel x={470} y={34} px={12} rows={MATAHARI} pal={{ Y: "#ffd25a", O: "#ffb02e" }} className="ill-float-b" />
      <Pixel x={36} y={52} px={9} rows={AWAN_PIX} pal={AWAN_PAL} className="ill-drift" />
      <Pixel x={360} y={120} px={7} rows={AWAN_PIX} pal={AWAN_PAL} className="ill-drift-slow" />
      <ellipse cx="290" cy="420" rx="150" ry="10" fill="#0b2a5a" opacity="0.16" />
      <g className="ill-float-a"><Iso ox={262} oy={214} s={34} cubes={pulau} /></g>
      <g className="ill-float-c"><Iso ox={92} oy={250} s={26} cubes={[[0, 0, 0, "bukuBiru"]]} /></g>
      <g className="ill-float-b"><Iso ox={480} oy={300} s={24} cubes={[[0, 0, 0, "bukuMerah"]]} /></g>
      <g className="ill-float-a"><Iso ox={150} oy={110} s={20} cubes={[[0, 0, 0, "awan"], [1, 0, 0, "awan"], [0, 1, 0, "awan"]]} /></g>
      <Pixel x={64} y={170} px={6} rows={KILAU} pal={KILAU_PAL} className="ill-blink" />
      <Pixel x={420} y={220} px={6} rows={KILAU} pal={KILAU_PAL} className="ill-blink-late" />
      <Pixel x={250} y={22} px={5} rows={KILAU} pal={KILAU_PAL} className="ill-blink" />
    </>
  );
}

function Kosong() {
  const c: Cube[] = [];
  for (let x = 0; x < 3; x++) for (let y = 0; y < 2; y++) c.push([x, y, 0, "rumput"]);
  c.push([1, 0, -1, "tanah"], [1, 0, 1, "rakKosong"], [2, 0, 1, "rakKosong"]);
  return (
    <>
      <Pixel x={20} y={26} px={6} rows={AWAN_PIX} pal={AWAN_PAL} className="ill-drift" />
      <g className="ill-float-a"><Iso ox={150} oy={120} s={30} cubes={c} /></g>
      <Pixel x={228} y={40} px={7} rows={TANYA} pal={{ X: "#f08a24" }} className="ill-float-b" />
      <Pixel x={60} y={150} px={5} rows={KILAU} pal={KILAU_PAL} className="ill-blink" />
    </>
  );
}

function Masuk() {
  return (
    <>
      <Pixel x={18} y={20} px={6} rows={AWAN_PIX} pal={AWAN_PAL} className="ill-drift" />
      <Pixel x={70} y={52} px={10} rows={KARTU} pal={KARTU_PAL} className="ill-float-a" />
      <g className="ill-float-c"><Iso ox={262} oy={140} s={22} cubes={[[0, 0, 0, "bukuKuning"], [0, 0, 1, "bukuBiru"]]} /></g>
      <Pixel x={36} y={150} px={5} rows={KILAU} pal={KILAU_PAL} className="ill-blink" />
      <Pixel x={262} y={30} px={6} rows={KILAU} pal={KILAU_PAL} className="ill-blink-late" />
    </>
  );
}

function Cari() {
  return (
    <>
      <g className="ill-float-c"><Iso ox={196} oy={120} s={30} cubes={[[0, 0, 0, "bukuMerah"], [1, 0, 0, "bukuBiru"], [0, 0, 1, "bukuKuning"]]} /></g>
      <Pixel x={44} y={40} px={9} rows={LUP} pal={LUP_PAL} className="ill-float-a" />
      <Pixel x={268} y={30} px={5} rows={KILAU} pal={KILAU_PAL} className="ill-blink" />
    </>
  );
}

const VIEWBOX: Record<IllustrationName, string> = { hero: "0 0 560 440", kosong: "0 0 320 220", masuk: "0 0 320 210", cari: "0 0 320 220" };

export default function IllustrationBlok({ name, className }: { name: IllustrationName; className?: string }) {
  return (
    <svg className={`illustration ill-blok ill-${name}${className ? ` ${className}` : ""}`} viewBox={VIEWBOX[name]} aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      {name === "hero" && <Hero />}
      {name === "kosong" && <Kosong />}
      {name === "masuk" && <Masuk />}
      {name === "cari" && <Cari />}
    </svg>
  );
}
