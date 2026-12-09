// Catálogo de la tienda de HYPE (escaparate: aún no se vende).
// Cada prenda se dibuja en SVG, así cambia de color al momento y no hacen falta fotos.
import type { Lang } from "./i18n";

export type Kind = "tee" | "hoodie" | "cap" | "tote" | "socks" | "beanie";
export type Print = "logo" | "spoilers" | "unomas" | "binge" | "fuego" | "frase" | "play";
export type Colorway = { id: string; es: string; eu: string; en: string; hex: string; light?: boolean };

export const COLORS: Record<string, Colorway> = {
  negro:   { id: "negro",   es: "Negro",   eu: "Beltza",   en: "Black",  hex: "#161112" },
  hueso:   { id: "hueso",   es: "Hueso",   eu: "Hezurra",  en: "Bone",   hex: "#eee5da", light: true },
  fuego:   { id: "fuego",   es: "Fuego",   eu: "Sua",      en: "Fire",   hex: "#e4470f" },
  granate: { id: "granate", es: "Granate", eu: "Granatea", en: "Maroon", hex: "#4b1521" },
  brasa:   { id: "brasa",   es: "Brasa",   eu: "Txingarra", en: "Ember", hex: "#2b1d1a" },
};

export type Product = {
  id: string; kind: Kind; print: Print; cat: "camis" | "sudas" | "acc";
  name: Record<Lang, string>; price: number; colors: string[]; sizes?: string[]; tag?: Record<Lang, string>;
};

const TALLAS = ["XS", "S", "M", "L", "XL", "XXL"];
const NUEVO = { es: "Nuevo", eu: "Berria", en: "New" };
const TOP = { es: "El favorito", eu: "Gogokoena", en: "Fan favourite" };

export const PRODUCTS: Product[] = [
  { id: "tee-logo", kind: "tee", print: "logo", cat: "camis", price: 29, colors: ["negro", "hueso", "fuego"], sizes: TALLAS, tag: TOP,
    name: { es: "Camiseta HYPE", eu: "HYPE kamiseta", en: "HYPE Tee" } },
  { id: "hoodie-binge", kind: "hoodie", print: "binge", cat: "sudas", price: 59, colors: ["negro", "granate", "hueso"], sizes: TALLAS, tag: NUEVO,
    name: { es: "Sudadera Modo Maratón", eu: "Maratoi Modua izerdia", en: "Binge Mode Hoodie" } },
  { id: "tee-spoilers", kind: "tee", print: "spoilers", cat: "camis", price: 29, colors: ["hueso", "negro"], sizes: TALLAS,
    name: { es: "Camiseta Sin Spoilers", eu: "Spoilerrik Ez kamiseta", en: "No Spoilers Tee" } },
  { id: "cap-logo", kind: "cap", print: "logo", cat: "acc", price: 27, colors: ["negro", "fuego", "hueso"],
    name: { es: "Gorra HYPE", eu: "HYPE txapela", en: "HYPE Cap" } },
  { id: "hoodie-fuego", kind: "hoodie", print: "fuego", cat: "sudas", price: 62, colors: ["negro", "brasa"], sizes: TALLAS,
    name: { es: "Sudadera Fuego", eu: "Su izerdia", en: "Fire Hoodie" } },
  { id: "tee-unomas", kind: "tee", print: "unomas", cat: "camis", price: 32, colors: ["fuego", "negro", "hueso"], sizes: TALLAS, tag: NUEVO,
    name: { es: "Camiseta Un capítulo más", eu: "Kapitulu Bat Gehiago kamiseta", en: "One More Episode Tee" } },
  { id: "tote-frase", kind: "tote", print: "frase", cat: "acc", price: 19, colors: ["hueso", "negro"],
    name: { es: "Bolsa Que no se te escape", eu: "Ez Zaizu Ihes Egingo poltsa", en: "Don't Miss It Tote" } },
  { id: "socks-play", kind: "socks", print: "play", cat: "acc", price: 14, colors: ["negro", "fuego", "hueso"], sizes: ["36-40", "41-46"],
    name: { es: "Calcetines Play", eu: "Play galtzerdiak", en: "Play Socks" } },
  { id: "beanie-logo", kind: "beanie", print: "logo", cat: "acc", price: 24, colors: ["fuego", "negro", "granate"],
    name: { es: "Gorro HYPE", eu: "HYPE txanoa", en: "HYPE Beanie" } },
];

export const euros = (n: number, lang: Lang) => new Intl.NumberFormat(lang === "en" ? "en-IE" : lang === "eu" ? "eu-ES" : "es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);

// ─── Dibujo ───────────────────────────────────────────────────────────────────

const shade = (hex: string, amt: number) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + amt * 255)));
  return `rgb(${f(n >> 16)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
};

function PrintArt({ print, cx, cy, s, ink }: { print: Print; cx: number; cy: number; s: number; ink: string }) {
  const T = (txt: string, y: number, size: number, extra: Record<string, unknown> = {}) => (
    <text x={cx} y={cy + y * s} textAnchor="middle" fill={ink} style={{ font: `900 ${size * s}px Unbounded, sans-serif`, letterSpacing: "-.04em" }} {...extra}>{txt}</text>
  );
  const spark = (x: number, y: number, r: number) => <circle cx={cx + x * s} cy={cy + y * s} r={r * s} fill="url(#hp-spark)" />;
  switch (print) {
    case "logo": return <g>{T("HYPE", 9, 30)}{spark(44, -14, 4.6)}</g>;
    case "spoilers": return (
      <g>{T("NO", -6, 22)}{T("SPOILERS", 16, 17)}
        <rect x={cx - 58 * s} y={cy + 9 * s} width={116 * s} height={4.5 * s} rx={2.25 * s} fill="url(#hp-flame)" transform={`rotate(-6 ${cx} ${cy + 11 * s})`} /></g>
    );
    case "unomas": return <g>{T("UN CAPÍTULO", -4, 13)}{T("MÁS", 22, 30)}{spark(36, 4, 4)}</g>;
    case "binge": return <g>{T("BINGE", -2, 24)}{T("MODE", 22, 24, { fill: "url(#hp-flame)" })}<rect x={cx - 26 * s} y={cy + 31 * s} width={52 * s} height={3 * s} rx={1.5 * s} fill={ink} opacity={0.5} /></g>;
    case "fuego": return (
      <g>
        <path d={`M${cx} ${cy - 52 * s} C ${cx + 34 * s} ${cy - 18 * s}, ${cx + 30 * s} ${cy + 14 * s}, ${cx} ${cy + 26 * s} C ${cx - 30 * s} ${cy + 14 * s}, ${cx - 28 * s} ${cy - 14 * s}, ${cx - 8 * s} ${cy - 24 * s} C ${cx - 10 * s} ${cy - 10 * s}, ${cx - 2 * s} ${cy - 4 * s}, ${cx + 4 * s} ${cy - 8 * s} C ${cx + 8 * s} ${cy - 24 * s}, ${cx + 4 * s} ${cy - 40 * s}, ${cx} ${cy - 52 * s} Z`} fill="url(#hp-flame)" />
        {T("HYPE", 50, 18)}
      </g>
    );
    case "frase": return <g>{T("QUE NO SE TE", -14, 12)}{T("ESCAPE NI UN", 4, 12)}{T("ESTRENO.", 24, 15, { fill: "url(#hp-flame)" })}</g>;
    case "play": return <path d={`M${cx - 9 * s} ${cy - 12 * s} L${cx + 13 * s} ${cy} L${cx - 9 * s} ${cy + 12 * s} Z`} fill="url(#hp-flame)" />;
  }
}

export function Garment({ p, color, size = 300 }: { p: Product; color: string; size?: number }) {
  const c = COLORS[color] ?? COLORS.negro;
  const ink = c.light ? "#1c100b" : "#fff3ec";
  const fill = c.hex, dark = shade(c.hex, c.light ? -0.1 : -0.06), line = shade(c.hex, c.light ? -0.18 : 0.2);
  const common = { fill, stroke: line, strokeWidth: 1.5, strokeLinejoin: "round" as const };
  let body: JSX.Element;
  switch (p.kind) {
    case "tee":
      body = (
        <g>
          <path {...common} d="M150 62 C170 80 230 80 250 62 L322 92 L366 160 L318 184 L298 152 L298 350 Q200 360 102 350 L102 152 L82 184 L34 160 L78 92 Z" />
          <path d="M150 62 C170 80 230 80 250 62 C236 92 164 92 150 62 Z" fill={dark} />
          <path d="M102 152 L102 350" stroke={line} strokeWidth="1" opacity=".6" />
          <PrintArt print={p.print} cx={200} cy={180} s={1.35} ink={ink} />
        </g>
      );
      break;
    case "hoodie":
      body = (
        <g>
          <path {...common} d="M140 78 L88 100 L44 300 Q60 314 84 310 L108 178 L108 356 Q200 366 292 356 L292 178 L316 310 Q340 314 356 300 L312 100 L260 78 Z" />
          <path d="M140 80 C132 26 268 26 260 80 C244 112 156 112 140 80 Z" fill={dark} stroke={line} strokeWidth="1.5" />
          <path d="M162 84 C172 104 228 104 238 84" fill="none" stroke={line} strokeWidth="1.5" />
          <path d="M184 100 L180 150 M216 100 L220 150" stroke={ink} strokeWidth="2.4" strokeLinecap="round" opacity=".7" />
          <path d="M140 282 L260 282 L274 336 L126 336 Z" fill={dark} />
          <PrintArt print={p.print} cx={200} cy={206} s={1.15} ink={ink} />
        </g>
      );
      break;
    case "cap":
      body = (
        <g>
          <path {...common} d="M96 236 C96 120 304 120 304 236 Z" />
          <path d="M200 124 L200 236 M140 140 Q160 190 152 236 M260 140 Q240 190 248 236" fill="none" stroke={line} strokeWidth="1.2" opacity=".7" />
          <path d="M80 236 Q200 262 340 238 Q318 284 204 286 Q100 284 80 236 Z" fill={dark} stroke={line} strokeWidth="1.5" />
          <circle cx="200" cy="124" r="7" fill={dark} />
          <PrintArt print={p.print} cx={200} cy={190} s={1.05} ink={ink} />
        </g>
      );
      break;
    case "tote":
      body = (
        <g>
          <path d="M150 150 C150 70 250 70 250 150" fill="none" stroke={dark} strokeWidth="14" strokeLinecap="round" />
          <path {...common} d="M104 146 L296 146 L306 352 L94 352 Z" />
          <PrintArt print={p.print} cx={200} cy={250} s={1.45} ink={ink} />
        </g>
      );
      break;
    case "socks": {
      const sock = (dx: number, rot: number) => (
        <g transform={`translate(${dx} 0) rotate(${rot} 200 200)`}>
          <path {...common} d="M170 54 L230 54 L230 240 Q232 292 282 304 Q324 314 318 342 Q312 366 268 360 L196 350 Q168 344 170 296 Z" />
          <rect x="170" y="54" width="60" height="26" fill={dark} />
          <path d="M268 360 Q300 356 316 344" fill="none" stroke="url(#hp-flame)" strokeWidth="9" strokeLinecap="round" />
          <PrintArt print={p.print} cx={200} cy={150} s={1.3} ink={ink} />
        </g>
      );
      body = <g>{sock(-56, -4)}{sock(40, 4)}</g>;
      break;
    }
    case "beanie":
      body = (
        <g>
          <circle cx="200" cy="96" r="28" fill={dark} stroke={line} strokeWidth="1.5" />
          <path {...common} d="M112 276 C104 120 296 120 288 276 Z" />
          {[0, 1, 2, 3, 4, 5, 6, 7].map(i => <path key={i} d={`M${136 + i * 18} 160 L${130 + i * 20} 240`} stroke={line} strokeWidth="1" opacity=".5" />)}
          <rect {...common} fill={dark} x="100" y="236" width="200" height="72" rx="20" />
          <PrintArt print={p.print} cx={200} cy={272} s={0.95} ink={ink} />
        </g>
      );
      break;
  }
  return (
    <svg viewBox="0 0 400 400" width={size} height={size} role="img" aria-label={`${p.name.es} · ${c.es}`} style={{ display: "block", width: "100%", height: "auto" }}>
      <defs>
        <linearGradient id="hp-flame" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#ffb057" /><stop offset=".45" stopColor="#ff5a1f" /><stop offset="1" stopColor="#e0245a" /></linearGradient>
        <radialGradient id="hp-spark"><stop offset="0" stopColor="#ffe27a" /><stop offset=".6" stopColor="#ff6a1a" /><stop offset="1" stopColor="#ff3d6e" /></radialGradient>
        <radialGradient id="hp-shadow"><stop offset="0" stopColor="#000" stopOpacity=".35" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="200" cy="372" rx="150" ry="14" fill="url(#hp-shadow)" />
      {body}
    </svg>
  );
}
