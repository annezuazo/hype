import { tr } from "../i18n";
// Piezas comunes de la versión de escritorio
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { IMG, details, providerLink } from "../api";
import { keyOf, useHype } from "../store";
import type { Detail, Media } from "../types";
import { I, Poster, ProviderBadge } from "../components/ui";

// ─── Tráiler de YouTube (en silencio; con botón de sonido) ──────────────────
export function Trailer({ id, sound }: { id: string; sound: boolean }) {
  const ref = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const w = ref.current?.contentWindow;
    if (!w) return;
    w.postMessage(JSON.stringify({ event: "command", func: sound ? "unMute" : "mute", args: [] }), "*");
    if (sound) w.postMessage(JSON.stringify({ event: "command", func: "setVolume", args: [80] }), "*");
  }, [sound]);
  return (
    <div className="d-video" aria-hidden>
      <iframe ref={ref} tabIndex={-1} title={tr("Tráiler")} allow="autoplay; encrypted-media"
        src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&controls=0&loop=1&playlist=${id}&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1&enablejsapi=1&hl=es&origin=${encodeURIComponent(location.origin)}`} />
    </div>
  );
}
export const SoundBtn = ({ on, set }: { on: boolean; set: (v: boolean) => void }) => (
  <button className="tap d-round" onClick={() => set(!on)} aria-label={on ? tr("Quitar el sonido") : tr("Poner el sonido")} aria-pressed={on}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" />{on ? <><path d="M16.5 8.5a5 5 0 0 1 0 7" /><path d="M19 6a8.5 8.5 0 0 1 0 12" /></> : <><path d="M17 9l5 5" /><path d="M22 9l-5 5" /></>}
    </svg>
  </button>
);

/** El enlace «Ver en…» de la primera plataforma tuya donde está */
export function useWatchOn(d: Detail | null) {
  const { myPlatforms } = useHype();
  const p = d?.where.stream.find(x => myPlatforms.includes(x.id)) ?? null;
  return p && d ? { p, href: providerLink(p, d.title) } : null;
}

// ─── Vista previa al pasar el ratón ─────────────────────────────────────────
export type Hover = { m: Media; rect: DOMRect } | null;
let hoverTimer: ReturnType<typeof setTimeout> | undefined;
export function useHover() {
  const [h, setH] = useState<Hover>(null);
  const enter = (m: Media, el: HTMLElement) => { clearTimeout(hoverTimer); hoverTimer = setTimeout(() => setH({ m, rect: el.getBoundingClientRect() }), 550); };
  const leave = () => clearTimeout(hoverTimer);
  return { h, setH, enter, leave };
}

export function Preview({ h, close }: { h: NonNullable<Hover>; close: () => void }) {
  const { open, inRadar, addToRadar, watched, markWatched } = useHype();
  const [d, setD] = useState<Detail | null>(null);
  const [sound, setSound] = useState(false);
  useEffect(() => { details(h.m.type, h.m.id).then(setD).catch(() => {}); }, [h.m.id, h.m.type]);
  const on = useWatchOn(d);
  const W = 360;
  const left = Math.max(16, Math.min(window.innerWidth - W - 16, h.rect.left + h.rect.width / 2 - W / 2));
  const top = Math.max(80, Math.min(window.innerHeight - 380, h.rect.top - 40));
  const seen = !!watched[keyOf(h.m)];
  const m = d ?? h.m;
  return createPortal(
    <div className="d-preview" style={{ left, top, width: W }} onMouseLeave={close}>
      <div style={{ position: "relative", height: 202, background: "#000" }}>
        {(m.backdrop || m.poster) && <img src={IMG(m.backdrop ?? m.poster, "w780") ?? undefined} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}
        {d?.trailer && <Trailer id={d.trailer} sound={sound} />}
        {d?.trailer && <span style={{ position: "absolute", right: 10, bottom: 10, zIndex: 2 }}><SoundBtn on={sound} set={setSound} /></span>}
      </div>
      <div style={{ padding: 14, display: "grid", gap: 10 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {on?.href && <a className="d-round d-light" href={on.href} target="_blank" rel="noopener noreferrer" aria-label={tr("Ver en {0}", on.p.name)} title={tr("Ver en {0}", on.p.name)}><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden><path d="M7 4l13 8-13 8z" fill="currentColor" /></svg></a>}
          <button className="tap d-round d-fire" onClick={() => !inRadar(m) && addToRadar(m, d?.where.stream ?? [])} aria-label={tr("Me da HYPE")} title={inRadar(m) ? tr("En tu radar") : tr("Me da HYPE")} aria-pressed={inRadar(m)}><span style={{ width: 18, height: 18, display: "grid" }}>{inRadar(m) ? I.check : I.flame}</span></button>
          <button className="tap d-round" disabled={!d || seen} onClick={() => d && markWatched(d)} aria-label={tr("La he visto")} title={seen ? tr("Ya la has visto") : tr("La he visto")} style={seen ? { background: "var(--flash)", color: "var(--on-flash)", borderColor: "transparent" } : undefined}><span style={{ width: 16, height: 16, display: "grid" }}>{I.check}</span></button>
          <button className="tap d-round" onClick={() => { close(); open(m); }} aria-label={tr("Más información")} title={tr("Más información")} style={{ marginLeft: "auto", transform: "rotate(-90deg)" }}><span style={{ width: 16, height: 16, display: "grid" }}>{I.back}</span></button>
        </div>
        <div style={{ font: "800 16px var(--display)", letterSpacing: "-.02em" }}>{m.title}</div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", font: "700 12.5px var(--sans)", color: "var(--mid)" }}>
          {m.rating ? <span style={{ color: "var(--flash)" }}>★ {m.rating.toFixed(1)}</span> : null}
          <span>{m.type === "movie" ? tr("Peli") : tr("Serie")}{m.year ? ` · ${m.year}` : ""}</span>
          {on && <ProviderBadge p={on.p} size={20} />}
        </div>
        {d && d.genres.length > 0 && <div className="muted" style={{ fontSize: 12 }}>{d.genres.slice(0, 3).join(" · ")}</div>}
      </div>
    </div>, document.body);
}

export function Card({ m, onHover, tag, width = 168 }: { m: Media; onHover: ReturnType<typeof useHover>; tag?: { text: string; ok: boolean }; width?: number }) {
  const { open, inRadar } = useHype();
  return (
    <div className="d-card" style={width ? { width } : undefined} onMouseEnter={e => onHover.enter(m, e.currentTarget)} onMouseLeave={onHover.leave}>
      <Poster m={m} width={width || undefined} tag={tag} showFlame={inRadar(m)} onClick={() => { clearTimeout(hoverTimer); onHover.setH(null); open(m); }} />
    </div>
  );
}

export function Row({ title, sub, children, action }: { title: string; sub?: string; children: ReactNode; action?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) => ref.current?.scrollBy({ left: dir * (ref.current.clientWidth - 200), behavior: "smooth" });
  return (
    <section className="d-row">
      <div className="d-row-head"><h2>{title}</h2>{sub && <span className="muted">{sub}</span>}<span style={{ marginLeft: "auto" }}>{action}</span></div>
      <div className="d-row-wrap">
        <button className="d-arrow left" onClick={() => scroll(-1)} aria-label={tr("Anteriores")}><span style={{ width: 22, height: 22, display: "grid" }}>{I.back}</span></button>
        <div ref={ref} className="d-row-list">{children}</div>
        <button className="d-arrow right" onClick={() => scroll(1)} aria-label={tr("Siguientes")}><span style={{ width: 22, height: 22, display: "grid", transform: "rotate(180deg)" }}>{I.back}</span></button>
      </div>
    </section>
  );
}

export const Skel = ({ n = 7, w = 168 }: { n?: number; w?: number }) => <>{Array.from({ length: n }).map((_, i) => <div key={i} className="skel" style={{ width: w || undefined, aspectRatio: "2 / 3", flexShrink: 0 }} />)}</>;

/** Ventana encima de la página (para pantallas pequeñas: editar perfil, ¿te compensa?, esta noche…) */
export function Modal({ children, onClose, width = 560 }: { children: ReactNode; onClose: () => void; width?: number }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);
  return (
    <div className="d-modal d-modal-center" onClick={onClose}>
      <div className="d-panel app" style={{ width: `min(${width}px, calc(100vw - 48px))` }} onClick={e => e.stopPropagation()}>{children}</div>
    </div>
  );
}
