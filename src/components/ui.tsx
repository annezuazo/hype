import { tr } from "../i18n";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { IMG, logoFor } from "../api";
import { useEmbers } from "../lib/embers";
import { useHype } from "../store";
import type { Media, Provider, Screen } from "../types";

// ─── Iconos ─────────────────────────────────────────────────────────────────
const sv = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
);
export const I = {
  home: sv(<><path d="M3 10.5L12 3l9 7.5" /><path d="M5 9.5V20h14V9.5" /></>),
  search: sv(<><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>),
  dice: sv(<><rect x="4" y="4" width="16" height="16" rx="4" /><circle cx="9" cy="9" r="1.2" fill="currentColor" /><circle cx="15" cy="15" r="1.2" fill="currentColor" /><circle cx="15" cy="9" r="1.2" fill="currentColor" /><circle cx="9" cy="15" r="1.2" fill="currentColor" /></>),
  flame: sv(<path d="M12 21c-4 0-7-2.6-7-6.4 0-3.3 2.4-5.3 3.6-7.8.3 1.8 1.4 3 2.6 3.4C11 7 12.4 4.6 14.8 3c-.4 2.6.9 4.6 2.3 6.4 1.2 1.5 1.9 3.2 1.9 5.2C19 18.4 16 21 12 21z" />),
  user: sv(<><circle cx="12" cy="8" r="3.6" /><path d="M4.5 20c1.2-3.6 4-5.4 7.5-5.4s6.3 1.8 7.5 5.4" /></>),
  back: sv(<path d="M15 5l-7 7 7 7" />),
  close: sv(<path d="M6 6l12 12M18 6L6 18" />),
  check: sv(<path d="M5 12.5l4.5 4.5L19 7.5" />),
  star: sv(<path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.7L12 16.6l-5.1 2.7 1-5.7-4.1-4 5.7-.8z" />),
  plus: sv(<path d="M12 5v14M5 12h14" />),
  arrow: sv(<><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></>),
  bell: sv(<><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20.5a2.2 2.2 0 0 0 4 0" /></>),
  calendar: sv(<><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M4 10h16M9 3v4M15 3v4" /></>),
  list: sv(<><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" fill="currentColor" /><circle cx="4.5" cy="12" r="1" fill="currentColor" /><circle cx="4.5" cy="18" r="1" fill="currentColor" /></>),
  euro: sv(<><path d="M18 6.5A7 7 0 1 0 18 17.5" /><path d="M4 10.5h9M4 13.5h9" /></>),
  share: sv(<><path d="M12 15V4" /><path d="M8 8l4-4 4 4" /><path d="M5 13v6h14v-6" /></>),
    shuffle: sv(<><path d="M4 7h3.5c4 0 5 10 9 10H20" /><path d="M4 17h3.5c1.6 0 2.6-1.6 3.5-3.4M20 7h-3.5c-1.7 0-2.8 1.5-3.6 3.3" /><path d="M17 4l3 3-3 3M17 14l3 3-3 3" /></>),
};

// ─── Logo ───────────────────────────────────────────────────────────────────
/** Logo. Con `ignite`, las letras se encienden una a una como un neón y al final salta la chispa. */
export function Logo({ size = 28, ignite = false, style }: { size?: number; ignite?: boolean; style?: CSSProperties }) {
  return (
    <span className={`logo${ignite ? " ignite" : ""}`} style={{ fontSize: size, ...style }} aria-label="HYPE">
      {ignite ? "HYPE".split("").map((l, i) => <span key={i} className="ign" style={{ animationDelay: `${0.35 + i * 0.22}s` }} aria-hidden>{l}</span>) : "HYPE"}
      <span className={`spark${ignite ? " a-spark" : ""}`} aria-hidden />
    </span>
  );
}

// ─── Brasas de fondo ────────────────────────────────────────────────────────
export function Embers({ count = 50 }: { count?: number }) {
  const cv = useRef<HTMLCanvasElement | null>(null);
  const zone = useRef<HTMLElement | null>(null);
  useEmbers(cv, zone, count);
  return <canvas ref={el => { cv.current = el; zone.current = el?.parentElement ?? null; }} className="live" aria-hidden />;
}

// ─── Póster (con relleno de color si no hay imagen) ─────────────────────────
const HUES = [12, 350, 24, 335, 4, 30];
export function Poster({ m, width, tag, onClick, showFlame }: { m: Pick<Media, "id" | "title" | "poster">; width?: number; tag?: { text: string; ok: boolean }; onClick?: () => void; showFlame?: boolean }) {
  const [failed, setFailed] = useState(false);
  const src = IMG(m.poster, width && width > 150 ? "w342" : "w185");
  const hue = HUES[m.id % HUES.length];
  const body = (
    <div className="poster" style={{ width: width ?? "100%" }}>
      {src && !failed
        ? <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} />
        : <div className="ph" style={{ background: `linear-gradient(160deg, hsl(${hue} 78% 36%), hsl(${hue - 22} 62% 13%))` }}>{m.title}</div>}
      {showFlame && <span className="flame" aria-label={tr("En tu radar")}>{I.flame}</span>}
      {tag && <span className={`tag ${tag.ok ? "ok" : "wait"}`}>{tag.text}</span>}
    </div>
  );
  return onClick ? <button className="tap" onClick={onClick} aria-label={m.title} style={{ display: "block", width: width ?? "100%" }}>{body}</button> : body;
}

/** Tarjeta de póster con título debajo */
export function MediaCard({ m, width }: { m: Media; width?: number }) {
  const { open, inRadar } = useHype();
  return (
    <div style={{ width: width ?? "100%", flexShrink: 0 }}>
      <Poster m={m} width={width} onClick={() => open(m)} showFlame={inRadar(m)} />
      <div className="card-title">{m.title}</div>
      <div className="card-sub">{m.type === "movie" ? tr("Peli") : tr("Serie")}{m.year ? ` · ${m.year}` : ""}</div>
    </div>
  );
}

// ─── Plataforma (logo o inicial con su color) ──────────────────────────────
const BRAND: [RegExp, string][] = [
  [/netflix/i, "#e50914"], [/prime|amazon/i, "#00a8e1"], [/disney/i, "#113ccf"], [/^max|hbo/i, "#002be7"],
  [/movistar/i, "#0b9bd7"], [/apple/i, "#2b2b2b"], [/filmin/i, "#e33c5a"], [/sky/i, "#5b2ddc"], [/rakuten/i, "#bf0000"], [/atres/i, "#ff6a00"],
];
export const brandColor = (name: string) => BRAND.find(([r]) => r.test(name))?.[1] ?? "#3a3150";

export function ProviderBadge({ p, size = 34 }: { p: Provider; size?: number }) {
  const [failed, setFailed] = useState(false);
  const src = IMG(p.logo || logoFor(p.id), "w92");
  return (
    <span className="prov" style={{ width: size, height: size, borderRadius: size * 0.28, background: brandColor(p.name), fontSize: size * 0.42 }} title={p.name}>
      {src && !failed ? <img src={src} alt={p.name} loading="lazy" onError={() => setFailed(true)} /> : p.name[0]}
    </span>
  );
}

// ─── Cabeceras ──────────────────────────────────────────────────────────────
export function Header({ title, right, back }: { title: ReactNode; right?: ReactNode; back?: boolean }) {
  const { back: goBack } = useHype();
  return (
    <header style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 20px 14px", flexShrink: 0 }}>
      {back && <button className="tap icon-btn" onClick={goBack} aria-label={tr("Volver")} style={{ border: 0, marginLeft: -10 }}>{I.back}</button>}
      <h1 className="h1" style={{ flex: 1 }}>{title}</h1>
      {right}
    </header>
  );
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section style={{ margin: "6px 0 22px" }}>
      <div className="pad" style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
        <h2 className="h2">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function SkelRow({ n = 4, width = 118 }: { n?: number; width?: number }) {
  return (
    <div className="hrow" aria-hidden>
      {Array.from({ length: n }).map((_, i) => <div key={i} className="skel" style={{ width, aspectRatio: "2 / 3", flexShrink: 0 }} />)}
    </div>
  );
}

export function DemoNote() {
  const { demo } = useHype();
  if (!demo) return null;
  return <div className="demo-note">{tr("Modo demo: títulos inventados. Pon tu clave de TMDB en Vercel y aparecerán las series y pelis reales.")}</div>;
}

// ─── Barra de pestañas ──────────────────────────────────────────────────────
const TABS: { s: Screen; label: string; icon: ReactNode }[] = [
  { s: "inicio", label: tr("Inicio"), icon: I.home },
  { s: "buscar", label: tr("Buscar"), icon: I.search },
  { s: "quevemos", label: tr("¿Qué vemos?"), icon: I.dice },
  { s: "radar", label: tr("Radar"), icon: I.flame },
  { s: "ajustes", label: tr("Tú"), icon: I.user },
];
export const TAB_SCREENS: Screen[] = TABS.map(t => t.s);

export function TabBar() {
  const { screen, tab, radar } = useHype();
  return (
    <nav className="tabbar">
      {TABS.map(t => (
        <button key={t.s} className="tap" onClick={() => tab(t.s)} aria-current={screen === t.s ? "page" : undefined} style={{ position: "relative" }}>
          {t.icon}
          {t.label}
          {t.s === "radar" && radar.length > 0 && (
            <span style={{ position: "absolute", top: 2, right: 12, minWidth: 16, height: 16, padding: "0 4px", borderRadius: 8, background: "var(--fire)", color: "#fff", font: "800 10px/16px var(--sans)" }}>{radar.length}</span>
          )}
        </button>
      ))}
    </nav>
  );
}

// ─── Aviso tipo notificación ────────────────────────────────────────────────
const ERROR_RE = /no se ha podido|sin conexión|bloquead|no hemos podido|error/i;

export function Banner({ framed }: { framed: boolean }) {
  const { notice, hideNotice, showcase, screen } = useHype();
  if (!notice) return null;

  if (!showcase) {
    // Encima de la barra de menú si la hay; si no, abajo del todo
    const bottom = TAB_SCREENS.includes(screen) ? "calc(84px + env(safe-area-inset-bottom))" : "calc(18px + env(safe-area-inset-bottom))";
    const ms = notice.ms ?? 4200;
    // A · Novedad (algo de tu radar): tarjeta con cartel
    if (notice.poster !== undefined) {
      return (
        <div key={notice.id} className="toast-card" role="status" style={{ bottom }}>
          <button className="tap" onClick={() => { hideNotice(); notice.onTap?.(); }} style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, minWidth: 0, textAlign: "left", color: "var(--ink)" }}>
            <span style={{ width: 42, flexShrink: 0 }}><Poster m={{ id: 7, title: "", poster: notice.poster }} width={42} /></span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "flex", alignItems: "center", gap: 6, font: "800 14.5px var(--sans)" }}>
                <span style={{ width: 14, height: 14, display: "grid", color: "var(--fire)", flexShrink: 0 }}>{I.flame}</span>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{notice.title ?? "HYPE"}</span>
              </span>
              <span style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 3, fontSize: 12.5, color: "var(--mid)" }}>
                {notice.provider && <ProviderBadge p={notice.provider} size={16} />}
                <span style={{ flex: 1, minWidth: 0 }}>{notice.text}</span>
              </span>
            </span>
            {notice.onTap && <span style={{ padding: "9px 14px", borderRadius: 999, background: "var(--ink)", color: "var(--bg)", font: "800 12.5px var(--sans)", flexShrink: 0 }}>{tr("Ver")}</span>}
          </button>
          <button className="tap" onClick={hideNotice} aria-label={tr("Cerrar")} style={{ width: 30, height: 30, flexShrink: 0, color: "var(--low)", font: "800 18px var(--sans)" }}>×</button>
          <span className="toast-time" style={{ animationDuration: `${ms}ms` }} />
        </div>
      );
    }
    // C · Confirmación o aviso pequeño: pastilla
    const bad = ERROR_RE.test(`${notice.title ?? ""}`);
    return (
      <button key={notice.id} className="toast-pill" role="status" style={{ bottom }} onClick={() => { hideNotice(); notice.onTap?.(); }}>
        <span style={{ width: 22, height: 22, flexShrink: 0, borderRadius: 11, display: "grid", placeItems: "center", background: bad ? "#ff5a6e" : "var(--flash)", color: bad ? "#fff" : "var(--on-flash)", font: "900 12px var(--sans)" }}>{bad ? "!" : "✓"}</span>
        <span style={{ minWidth: 0, textAlign: "left" }}>
          <span style={{ display: "block", font: "800 13.5px var(--sans)" }}>{notice.title ?? tr("Hecho")}</span>
          {notice.text && <span style={{ display: "block", font: "600 12px/1.35 var(--sans)", opacity: 0.7, marginTop: 1 }}>{notice.text}</span>}
        </span>
      </button>
    );
  }

  return (
    <button key={notice.id} className="tap banner" role="status" style={{ top: framed ? 44 : "calc(10px + env(safe-area-inset-top))" }}
      onClick={() => { hideNotice(); notice.onTap?.(); }}>
      {/* En la web: el icono real de la app, como en una notificación del móvil */}
      {showcase ? <img className="banner-app" src="/icon-192.png" alt="" aria-hidden /> : <span className="ico" aria-hidden>H</span>}
      <span style={{ flex: 1, minWidth: 0, font: "500 13.5px/1.35 var(--sans)" }}>
        <span style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 2 }}>
          <b>{notice.title ?? "HYPE"}</b><small>{tr("ahora")}</small>
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {notice.provider && <ProviderBadge p={notice.provider} size={18} />}
          <span style={{ flex: 1, minWidth: 0 }}>{notice.text}</span>
        </span>
      </span>
      {notice.poster !== undefined && <span className="banner-thumb"><Poster m={{ id: 7, title: "", poster: notice.poster }} width={40} /></span>}
    </button>
  );
}
