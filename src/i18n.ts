// Idioma de la app: castellano, euskera o inglés.
// El texto en castellano es la clave; las traducciones están en i18n-dict.ts.
// Cambiar de idioma guarda la elección y recarga la app (así todo queda en el idioma nuevo).
import { DICT } from "./i18n-dict";

export type Lang = "es" | "eu" | "en";
export const LANGS: { code: Lang; native: string; es: string; sample: string }[] = [
  { code: "es", native: "Castellano", es: "Español", sample: "¿Qué vemos hoy?" },
  { code: "eu", native: "Euskara", es: "Euskera", sample: "Zer ikusiko dugu gaur?" },
  { code: "en", native: "English", es: "Inglés", sample: "What are we watching tonight?" },
];

function detect(): Lang {
  try {
    const saved = localStorage.getItem("hype:lang");
    if (saved === "es" || saved === "eu" || saved === "en") return saved;
  } catch { /* sin almacenamiento */ }
  const nav = (typeof navigator !== "undefined" ? navigator.languages?.[0] ?? navigator.language : "es").toLowerCase();
  if (nav.startsWith("eu")) return "eu";
  if (nav.startsWith("en")) return "en";
  return "es";
}

export const LANG: Lang = detect();
/** Para fechas (toLocaleDateString) */
export const LOCALE = LANG === "en" ? "en-GB" : LANG === "eu" ? "eu-ES" : "es-ES";
/** Para TMDB: en euskera casi no hay sinopsis, así que usamos las de castellano */
export const TMDB_LANG = LANG === "en" ? "en-US" : "es-ES";

if (typeof document !== "undefined") document.documentElement.lang = LANG;

export function setLang(l: Lang) {
  try { localStorage.setItem("hype:lang", l); } catch { /* sin almacenamiento */ }
  location.reload();
}

/** Traduce un texto. {0}, {1}… se cambian por los valores que se pasan. */
export function tr(es: string, ...vals: unknown[]): string {
  const out = LANG === "es" ? es : DICT[es]?.[LANG === "eu" ? 0 : 1] ?? es;
  return vals.length ? out.replace(/\{(\d+)\}/g, (_, i) => String(vals[Number(i)] ?? "")) : out;
}

// Fechas en euskera hechas a mano (no todos los navegadores traen los nombres en euskera)
const EU_M = ["urtarrila", "otsaila", "martxoa", "apirila", "maiatza", "ekaina", "uztaila", "abuztua", "iraila", "urria", "azaroa", "abendua"];
const EU_MS = ["urt.", "ots.", "mar.", "api.", "mai.", "eka.", "uzt.", "abu.", "ira.", "urr.", "aza.", "abe."];
const EU_D = ["igandea", "astelehena", "asteartea", "asteazkena", "osteguna", "ostirala", "larunbata"];
const EU_DS = ["ig.", "al.", "ar.", "az.", "og.", "or.", "lr."];
const EU_DN = ["I", "A", "A", "A", "O", "O", "L"];
/** Como toLocaleDateString, en el idioma de la app */
export function fmtDate(d: Date, o: Intl.DateTimeFormatOptions): string {
  if (LANG !== "eu") return d.toLocaleDateString(LOCALE, o);
  const m = d.getMonth(), wd = d.getDay(), day = d.getDate(), y = d.getFullYear();
  const month = o.month === "short" ? EU_MS[m] : EU_M[m];
  const week = o.weekday === "short" ? EU_DS[wd] : o.weekday === "narrow" ? EU_DN[wd] : EU_D[wd];
  if (o.weekday && !o.day && !o.month) return week;
  if (o.month && !o.day && !o.weekday) return o.year ? `${y}ko ${month}` : month;
  const date = o.month ? `${month}ren ${day}` : String(day);
  return o.weekday ? `${week}, ${date}` : date;
}
