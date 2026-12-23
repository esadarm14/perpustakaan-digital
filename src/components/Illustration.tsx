import { useId } from "react";
import IllustrationBlok from "./IllustrationBlok";

/**
 * Ilustrasi vektor buatan sendiri bergaya "Liquid Glass" + Material 3
 * Expressive: gradasi cerah, panel kaca tembus pandang dengan kilap tepi,
 * dan elemen yang melayang pelan. Ringan (inline SVG, tanpa file gambar),
 * tajam di layar apa pun, dan animasinya mati otomatis bila pengguna
 * meminta gerakan dikurangi (lihat .ill-* di globals.css).
 */
export type IllustrationName = "hero" | "kosong" | "masuk" | "cari";

type Props = { name: IllustrationName; className?: string; title?: string };

/** Bintang empat sudut (kilau). */
function sparkle(cx: number, cy: number, r: number) {
  const k = r * 0.28;
  return `M${cx} ${cy - r} C${cx + k} ${cy - k} ${cx + k} ${cy - k} ${cx + r} ${cy} C${cx + k} ${cy + k} ${cx + k} ${cy + k} ${cx} ${cy + r} C${cx - k} ${cy + k} ${cx - k} ${cy + k} ${cx - r} ${cy} C${cx - k} ${cy - k} ${cx - k} ${cy - k} ${cx} ${cy - r}Z`;
}

function Defs({ p }: { p: string }) {
  return (
    <defs>
      <linearGradient id={`${p}blue`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4aa3ff" /><stop offset="1" stopColor="#1652d9" /></linearGradient>
      <linearGradient id={`${p}cyan`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7ef0ff" /><stop offset="1" stopColor="#14a6e0" /></linearGradient>
      <linearGradient id={`${p}orange`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffd27a" /><stop offset="1" stopColor="#ff7a1a" /></linearGradient>
      <linearGradient id={`${p}violet`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#c3b0ff" /><stop offset="1" stopColor="#6a45ff" /></linearGradient>
      <linearGradient id={`${p}pink`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffb3d1" /><stop offset="1" stopColor="#ff4f87" /></linearGradient>
      <linearGradient id={`${p}mint`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#9ff5cf" /><stop offset="1" stopColor="#13b47c" /></linearGradient>
      <linearGradient id={`${p}page`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#e4efff" /></linearGradient>
      <linearGradient id={`${p}glass`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" stopOpacity="0.62" /><stop offset="0.55" stopColor="#ffffff" stopOpacity="0.18" /><stop offset="1" stopColor="#ffffff" stopOpacity="0.32" /></linearGradient>
      <linearGradient id={`${p}rim`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" stopOpacity="0.95" /><stop offset="0.5" stopColor="#ffffff" stopOpacity="0.15" /><stop offset="1" stopColor="#ffffff" stopOpacity="0.7" /></linearGradient>
      <radialGradient id={`${p}orb`} cx="0.32" cy="0.28" r="0.75"><stop offset="0" stopColor="#ffffff" stopOpacity="0.9" /><stop offset="0.35" stopColor="#ffffff" stopOpacity="0.25" /><stop offset="1" stopColor="#ffffff" stopOpacity="0.06" /></radialGradient>
      <filter id={`${p}blur`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="26" /></filter>
      <filter id={`${p}shadow`} x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="14" stdDeviation="14" floodColor="#071b4d" floodOpacity="0.28" /></filter>
    </defs>
  );
}

/** Gelembung kaca dengan kilap. */
function Orb({ p, cx, cy, r, className }: { p: string; cx: number; cy: number; r: number; className?: string }) {
  return (
    <g className={className}>
      <circle cx={cx} cy={cy} r={r} fill={`url(#${p}orb)`} stroke={`url(#${p}rim)`} strokeWidth="1.5" />
      <ellipse cx={cx - r * 0.35} cy={cy - r * 0.42} rx={r * 0.32} ry={r * 0.16} fill="#fff" opacity="0.85" transform={`rotate(-30 ${cx - r * 0.35} ${cy - r * 0.42})`} />
    </g>
  );
}

function Hero({ p }: { p: string }) {
  return (
    <>
      {/* cahaya latar */}
      <circle cx="150" cy="120" r="110" fill="#5ee7ff" opacity="0.55" filter={`url(#${p}blur)`} />
      <circle cx="430" cy="110" r="95" fill="#a98bff" opacity="0.55" filter={`url(#${p}blur)`} />
      <circle cx="420" cy="350" r="110" fill="#ffae5c" opacity="0.5" filter={`url(#${p}blur)`} />

      {/* panel kaca belakang */}
      <g transform="rotate(-7 290 200)">
        <rect x="128" y="52" width="320" height="290" rx="52" fill={`url(#${p}glass)`} stroke={`url(#${p}rim)`} strokeWidth="1.6" />
        <rect x="160" y="84" width="120" height="14" rx="7" fill="#fff" opacity="0.55" />
        <rect x="160" y="108" width="78" height="10" rx="5" fill="#fff" opacity="0.35" />
      </g>

      {/* planet bercincin */}
      <g className="ill-float-b">
        <ellipse cx="420" cy="112" rx="66" ry="17" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="6" transform="rotate(-18 420 112)" />
        <circle cx="420" cy="112" r="40" fill={`url(#${p}orange)`} filter={`url(#${p}shadow)`} />
        <path d="M388 100 Q420 88 452 104" stroke="#fff" strokeOpacity="0.35" strokeWidth="6" fill="none" strokeLinecap="round" />
        <path d="M356 132 Q420 150 486 98" fill="none" stroke="#fff" strokeOpacity="0.95" strokeWidth="6" strokeLinecap="round" />
        <ellipse cx="404" cy="94" rx="10" ry="6" fill="#fff" opacity="0.7" transform="rotate(-25 404 94)" />
      </g>

      {/* buku terbuka */}
      <ellipse cx="282" cy="378" rx="190" ry="14" fill="#071b4d" opacity="0.18" />
      <g filter={`url(#${p}shadow)`}>
        <path d="M96 334 Q282 300 468 334 L468 360 Q282 326 96 360 Z" fill={`url(#${p}blue)`} />
        <path d="M108 328 Q196 288 282 318 L282 182 Q196 152 108 192 Z" fill={`url(#${p}page)`} />
        <path d="M456 328 Q368 288 282 318 L282 182 Q368 152 456 192 Z" fill={`url(#${p}page)`} />
      </g>
      <path d="M282 182 L282 318" stroke="#b9cff0" strokeWidth="2" />
      <g stroke="#bcd3f3" strokeWidth="6" strokeLinecap="round" fill="none">
        <path d="M134 218 Q190 196 254 212" /><path d="M134 244 Q190 222 254 238" /><path d="M134 270 Q178 254 226 262" />
        <path d="M310 212 Q374 196 430 218" /><path d="M310 238 Q374 222 430 244" />
      </g>
      {/* halaman yang sedang dibalik */}
      <path className="ill-page" d="M282 318 L282 182 Q340 128 418 134 Q352 170 282 318 Z" fill="#ffffff" opacity="0.92" />

      {/* imajinasi yang keluar dari buku */}
      <g className="ill-float-a">
        <path d={sparkle(250, 120, 22)} fill={`url(#${p}orange)`} />
        <path d={sparkle(312, 74, 13)} fill="#fff" />
        <path d={sparkle(196, 150, 10)} fill="#fff" opacity="0.9" />
        <circle cx="340" cy="112" r="5" fill="#fff" />
        <circle cx="222" cy="92" r="4" fill="#ffd27a" />
      </g>

      {/* pesawat kertas */}
      <g className="ill-float-c">
        <path d="M66 112 L150 84 L124 150 L108 124 Z" fill="#fff" />
        <path d="M108 124 L150 84 L118 132 Z" fill="#d6e6ff" />
        <path d="M60 150 Q40 132 62 120" stroke="#fff" strokeOpacity="0.7" strokeWidth="3" fill="none" strokeLinecap="round" strokeDasharray="2 8" />
      </g>

      {/* tumpukan buku */}
      <g filter={`url(#${p}shadow)`}>
        <rect x="378" y="388" width="150" height="28" rx="9" fill={`url(#${p}violet)`} />
        <rect x="392" y="360" width="128" height="28" rx="9" fill={`url(#${p}mint)`} />
        <rect x="386" y="332" width="138" height="28" rx="9" fill={`url(#${p}pink)`} />
      </g>
      <g fill="#fff" opacity="0.75">
        <rect x="392" y="398" width="60" height="6" rx="3" /><rect x="404" y="370" width="44" height="6" rx="3" /><rect x="398" y="342" width="52" height="6" rx="3" />
      </g>

      {/* kartu kaca melayang */}
      <g className="ill-float-b">
        <rect x="28" y="236" width="126" height="56" rx="28" fill={`url(#${p}glass)`} stroke={`url(#${p}rim)`} strokeWidth="1.5" />
        <circle cx="58" cy="264" r="16" fill={`url(#${p}pink)`} />
        <path d="M58 272 C46 264 50 254 58 259 C66 254 70 264 58 272Z" fill="#fff" />
        <rect x="82" y="254" width="54" height="8" rx="4" fill="#fff" opacity="0.85" />
        <rect x="82" y="268" width="36" height="7" rx="3.5" fill="#fff" opacity="0.5" />
      </g>

      <Orb p={p} cx={78} cy={352} r={26} className="ill-float-a" />
      <Orb p={p} cx={520} cy={232} r={18} className="ill-float-c" />
      <Orb p={p} cx={204} cy={40} r={12} className="ill-float-b" />
    </>
  );
}

function Kosong({ p }: { p: string }) {
  return (
    <>
      <circle cx="120" cy="90" r="70" fill="#5ee7ff" opacity="0.45" filter={`url(#${p}blur)`} />
      <circle cx="230" cy="150" r="70" fill="#ffae5c" opacity="0.4" filter={`url(#${p}blur)`} />
      <ellipse cx="160" cy="196" rx="110" ry="9" fill="#071b4d" opacity="0.12" />
      <g filter={`url(#${p}shadow)`}>
        <rect x="70" y="160" width="140" height="26" rx="9" fill={`url(#${p}violet)`} />
        <rect x="84" y="134" width="118" height="26" rx="9" fill={`url(#${p}cyan)`} />
      </g>
      <g fill="#fff" opacity="0.75"><rect x="84" y="170" width="56" height="6" rx="3" /><rect x="98" y="144" width="40" height="6" rx="3" /></g>
      {/* kaca pembesar */}
      <g className="ill-float-a">
        <rect x="232" y="118" width="16" height="58" rx="8" fill={`url(#${p}orange)`} transform="rotate(-40 240 147)" />
        <circle cx="206" cy="86" r="48" fill={`url(#${p}orb)`} stroke={`url(#${p}blue)`} strokeWidth="10" />
        <ellipse cx="188" cy="66" rx="16" ry="8" fill="#fff" opacity="0.85" transform="rotate(-30 188 66)" />
        <path d={sparkle(214, 94, 14)} fill={`url(#${p}orange)`} />
      </g>
      <path className="ill-float-b" d={sparkle(62, 70, 12)} fill={`url(#${p}pink)`} />
      <path className="ill-float-c" d={sparkle(276, 40, 9)} fill={`url(#${p}violet)`} />
      <Orb p={p} cx={40} cy={140} r={14} className="ill-float-c" />
    </>
  );
}

function Masuk({ p }: { p: string }) {
  return (
    <>
      <circle cx="90" cy="80" r="70" fill="#5ee7ff" opacity="0.45" filter={`url(#${p}blur)`} />
      <circle cx="240" cy="130" r="70" fill="#a98bff" opacity="0.45" filter={`url(#${p}blur)`} />
      {/* kartu anggota kaca */}
      <g transform="rotate(-8 160 110)" filter={`url(#${p}shadow)`}>
        <rect x="64" y="46" width="200" height="128" rx="26" fill={`url(#${p}blue)`} />
        <rect x="64" y="46" width="200" height="128" rx="26" fill={`url(#${p}glass)`} stroke={`url(#${p}rim)`} strokeWidth="1.5" />
        <circle cx="110" cy="100" r="24" fill={`url(#${p}orange)`} />
        <circle cx="110" cy="94" r="9" fill="#fff" />
        <path d="M94 116 Q110 100 126 116" fill="#fff" />
        <rect x="146" y="82" width="90" height="12" rx="6" fill="#fff" opacity="0.9" />
        <rect x="146" y="104" width="62" height="9" rx="4.5" fill="#fff" opacity="0.55" />
        <g fill="#fff" opacity="0.85">
          <rect x="88" y="142" width="8" height="18" rx="2" /><rect x="100" y="142" width="4" height="18" rx="2" /><rect x="108" y="142" width="10" height="18" rx="2" /><rect x="122" y="142" width="4" height="18" rx="2" /><rect x="130" y="142" width="8" height="18" rx="2" />
        </g>
      </g>
      <path className="ill-float-a" d={sparkle(272, 52, 16)} fill={`url(#${p}orange)`} />
      <path className="ill-float-b" d={sparkle(48, 160, 11)} fill={`url(#${p}pink)`} />
      <Orb p={p} cx={286} cy={170} r={16} className="ill-float-c" />
      <Orb p={p} cx={40} cy={50} r={12} className="ill-float-a" />
    </>
  );
}

function Cari({ p }: { p: string }) {
  return (
    <>
      <circle cx="160" cy="100" r="80" fill="#a98bff" opacity="0.35" filter={`url(#${p}blur)`} />
      <ellipse cx="160" cy="196" rx="100" ry="8" fill="#071b4d" opacity="0.1" />
      <g filter={`url(#${p}shadow)`}>
        <rect x="96" y="58" width="56" height="128" rx="10" fill={`url(#${p}pink)`} />
        <rect x="156" y="74" width="48" height="112" rx="10" fill={`url(#${p}cyan)`} />
        <rect x="208" y="92" width="44" height="94" rx="10" fill={`url(#${p}mint)`} transform="rotate(10 230 139)" />
      </g>
      <g fill="#fff" opacity="0.7"><rect x="112" y="76" width="24" height="6" rx="3" /><rect x="168" y="92" width="24" height="6" rx="3" /></g>
      <g className="ill-float-a">
        <circle cx="86" cy="118" r="34" fill={`url(#${p}orb)`} stroke={`url(#${p}blue)`} strokeWidth="8" />
        <rect x="52" y="148" width="12" height="40" rx="6" fill={`url(#${p}orange)`} transform="rotate(40 58 168)" />
        <text x="86" y="130" textAnchor="middle" fontSize="34" fontWeight="800" fill="#1652d9">?</text>
      </g>
      <path className="ill-float-b" d={sparkle(268, 54, 12)} fill={`url(#${p}orange)`} />
    </>
  );
}

const VIEWBOX: Record<IllustrationName, string> = {
  hero: "0 0 560 440",
  kosong: "0 0 320 220",
  masuk: "0 0 320 210",
  cari: "0 0 320 220",
};

/** Menampilkan versi ilustrasi sesuai tema (html[data-theme]); CSS yang memilih. */
export default function Illustration(props: Props) {
  return (
    <>
      <IllustrationKaca {...props} className={`${props.className ?? ""} ill-tema-kaca`} />
      <IllustrationBlok name={props.name} className={`${props.className ?? ""} ill-tema-blok`} />
    </>
  );
}

function IllustrationKaca({ name, className, title }: Props) {
  const p = useId().replace(/[^a-zA-Z0-9]/g, "") + name;
  return (
    <svg
      className={`illustration ill-${name}${className ? ` ${className}` : ""}`}
      viewBox={VIEWBOX[name]}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      xmlns="http://www.w3.org/2000/svg"
    >
      <Defs p={p} />
      {name === "hero" && <Hero p={p} />}
      {name === "kosong" && <Kosong p={p} />}
      {name === "masuk" && <Masuk p={p} />}
      {name === "cari" && <Cari p={p} />}
    </svg>
  );
}
