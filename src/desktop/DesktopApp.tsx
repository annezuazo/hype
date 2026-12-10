// HYPE en el ordenador: la misma app (misma cuenta y datos) con pantallas pensadas para pantalla grande.
// En el móvil no se usa nunca.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { IMG, cleanProviders, details, discover, providerLink, trending } from "../api";
import { keyOf, useHype } from "../store";
import type { Detail, Media, MediaType, Screen } from "../types";
import { shuffle } from "../util";
import { Banner, I, Logo, Poster, ProviderBadge } from "../components/ui";
import { SCREENS } from "../HypeApp";
import { CATEGORIES, catByKey, catFor, catGenres } from "../genres";
import { Avatar, OpinionesPreview, SeenCard, TopHype, useHypeScore } from "../screens/Social";
import { AddToList, PlanButton } from "../screens/Listas";
import { PorDondeVas } from "../screens/Capitulos";
import { ProviderRow } from "../screens/Detalle";
import { radarStatus } from "../screens/Home";
import "./desktop.css";

const AUTH: Screen[] = ["bienvenida", "cuenta", "plataformas"];
const NAV: [Screen, string][] = [["inicio", "Inicio"], ["buscar", "Buscar"], ["quevemos", "¿Qué vemos?"], ["radar", "Radar"], ["listas", "Listas"], ["calendario", "Estrenos"]];

// ─── Tráiler de YouTube (en silencio; con botón de sonido) ──────────────────
function Trailer({ id, sound }: { id: string; sound: boolean }) {
  const ref = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const w = ref.current?.contentWindow;
    if (!w) return;
    w.postMessage(JSON.stringify({ event: "command", func: sound ? "unMute" : "mute", args: [] }), "*");
    if (sound) w.postMessage(JSON.stringify({ event: "command", func: "setVolume", args: [80] }), "*");
  }, [sound]);
  return (
    <div className="d-video" aria-hidden>
      <iframe ref={ref} tabIndex={-1} title="Tráiler" allow="autoplay; encrypted-media"
        src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&controls=0&loop=1&playlist=${id}&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1&enablejsapi=1&hl=es&origin=${encodeURIComponent(location.origin)}`} />
    </div>
  );
}
const SoundBtn = ({ on, set }: { on: boolean; set: (v: boolean) => void }) => (
  <button className="tap d-round" onClick={() => set(!on)} aria-label={on ? "Quitar el sonido" : "Poner el sonido"} aria-pressed={on}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" />{on ? <><path d="M16.5 8.5a5 5 0 0 1 0 7" /><path d="M19 6a8.5 8.5 0 0 1 0 12" /></> : <><path d="M17 9l5 5" /><path d="M22 9l-5 5" /></>}
    </svg>
  </button>
);

/** El enlace «Ver en…» de la primera plataforma tuya donde está */
function useWatchOn(d: Detail | null) {
  const { myPlatforms } = useHype();
  const p = d?.where.stream.find(x => myPlatforms.includes(x.id)) ?? null;
  return p && d ? { p, href: providerLink(p, d.title) } : null;
}

// ─── Vista previa al pasar el ratón ─────────────────────────────────────────
type Hover = { m: Media; rect: DOMRect } | null;
let hoverTimer: ReturnType<typeof setTimeout> | undefined;
function useHover() {
  const [h, setH] = useState<Hover>(null);
  const enter = (m: Media, el: HTMLElement) => { clearTimeout(hoverTimer); hoverTimer = setTimeout(() => setH({ m, rect: el.getBoundingClientRect() }), 550); };
  const leave = () => clearTimeout(hoverTimer);
  return { h, setH, enter, leave };
}

function Preview({ h, close }: { h: NonNullable<Hover>; close: () => void }) {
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
          {on?.href && <a className="d-round d-light" href={on.href} target="_blank" rel="noopener noreferrer" aria-label={`Ver en ${on.p.name}`} title={`Ver en ${on.p.name}`}><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden><path d="M7 4l13 8-13 8z" fill="currentColor" /></svg></a>}
          <button className="tap d-round d-fire" onClick={() => !inRadar(m) && addToRadar(m, d?.where.stream ?? [])} aria-label="Me da HYPE" title={inRadar(m) ? "En tu radar" : "Me da HYPE"} aria-pressed={inRadar(m)}><span style={{ width: 18, height: 18, display: "grid" }}>{inRadar(m) ? I.check : I.flame}</span></button>
          <button className="tap d-round" disabled={!d || seen} onClick={() => d && markWatched(d)} aria-label="La he visto" title={seen ? "Ya la has visto" : "La he visto"} style={seen ? { background: "var(--flash)", color: "var(--on-flash)", borderColor: "transparent" } : undefined}><span style={{ width: 16, height: 16, display: "grid" }}>{I.check}</span></button>
          <button className="tap d-round" onClick={() => { close(); open(m); }} aria-label="Más información" title="Más información" style={{ marginLeft: "auto", transform: "rotate(-90deg)" }}><span style={{ width: 16, height: 16, display: "grid" }}>{I.back}</span></button>
        </div>
        <div style={{ font: "800 16px var(--display)", letterSpacing: "-.02em" }}>{m.title}</div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", font: "700 12.5px var(--sans)", color: "var(--mid)" }}>
          {m.rating ? <span style={{ color: "var(--flash)" }}>★ {m.rating.toFixed(1)}</span> : null}
          <span>{m.type === "movie" ? "Peli" : "Serie"}{m.year ? ` · ${m.year}` : ""}</span>
          {on && <ProviderBadge p={on.p} size={20} />}
        </div>
        {d && d.genres.length > 0 && <div className="muted" style={{ fontSize: 12 }}>{d.genres.slice(0, 3).join(" · ")}</div>}
      </div>
    </div>, document.body);
}

function Card({ m, onHover, tag, width = 168 }: { m: Media; onHover: ReturnType<typeof useHover>; tag?: { text: string; ok: boolean }; width?: number }) {
  const { open, inRadar } = useHype();
  return (
    <div className="d-card" style={width ? { width } : undefined} onMouseEnter={e => onHover.enter(m, e.currentTarget)} onMouseLeave={onHover.leave}>
      <Poster m={m} width={width || undefined} tag={tag} showFlame={inRadar(m)} onClick={() => open(m)} />
    </div>
  );
}

function Row({ title, sub, children, action }: { title: string; sub?: string; children: ReactNode; action?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) => ref.current?.scrollBy({ left: dir * (ref.current.clientWidth - 200), behavior: "smooth" });
  return (
    <section className="d-row">
      <div className="d-row-head"><h2>{title}</h2>{sub && <span className="muted">{sub}</span>}<span style={{ marginLeft: "auto" }}>{action}</span></div>
      <div className="d-row-wrap">
        <button className="d-arrow left" onClick={() => scroll(-1)} aria-label="Anteriores"><span style={{ width: 22, height: 22, display: "grid" }}>{I.back}</span></button>
        <div ref={ref} className="d-row-list">{children}</div>
        <button className="d-arrow right" onClick={() => scroll(1)} aria-label="Siguientes"><span style={{ width: 22, height: 22, display: "grid", transform: "rotate(180deg)" }}>{I.back}</span></button>
      </div>
    </section>
  );
}

// ─── Inicio ─────────────────────────────────────────────────────────────────
function DeskInicio() {
  const { radar, avail, myPlatforms, checkRadar, open, progress, watched, inRadar, addToRadar, tab } = useHype();
  const hv = useHover();
  const [trend, setTrend] = useState<Media[] | null>(null);
  const [mine, setMine] = useState<Media[] | null>(null);
  const [hero, setHero] = useState<Detail | null>(null);
  const [heroWhy, setHeroWhy] = useState("");
  const [playing, setPlaying] = useState(false);
  const [sound, setSound] = useState(false);
  const [following, setFollowing] = useState<Detail[]>([]);

  useEffect(() => {
    trending("all").then(setTrend).catch(() => setTrend([]));
    if (myPlatforms.length) Promise.all([discover({ type: "tv", providers: myPlatforms }), discover({ type: "movie", providers: myPlatforms })]).then(([a, b]) => setMine(shuffle([...a, ...b]))).catch(() => setMine([]));
    Promise.all(Object.keys(progress).slice(0, 12).map(id => details("tv", Number(id)).catch(() => null))).then(r => setFollowing(r.filter(Boolean) as Detail[]));
    const t = setTimeout(checkRadar, 1200);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Lo de arriba: algo de tu radar que ya puedes ver; si no, lo que más hype da
  useEffect(() => {
    if (hero) return;
    const ready = radar.find(r => (avail[keyOf(r)] ?? []).some(p => myPlatforms.includes(p.id)));
    const pick = ready ?? trend?.find(t => t.backdrop) ?? trend?.[0];
    if (!pick) return;
    setHeroWhy(ready ? "Ya en tu plataforma · estaba en tu radar" : "Lo que más hype da esta semana");
    details(pick.type, pick.id).then(setHero).catch(() => {});
  }, [radar, avail, trend]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!hero?.trailer || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setPlaying(true), 2000);
    return () => clearTimeout(t);
  }, [hero?.trailer]);
  const on = useWatchOn(hero);
  const hype = useHypeScore(hero, 0);

  return (
    <div className="d-page">
      <div className="d-hero">
        {hero?.backdrop && <img src={IMG(hero.backdrop, "w1280") ?? undefined} alt="" className="d-hero-img" style={{ opacity: playing ? 0 : 1 }} />}
        {playing && hero?.trailer && <Trailer id={hero.trailer} sound={sound} />}
        <div className="d-hero-shade" />
        {hero && (
          <div className="d-hero-text">
            <span className="d-pill">{heroWhy}</span>
            <h1>{hero.title}</h1>
            <div className="d-meta">
              {hero.rating ? <span style={{ color: "var(--flash)" }}>★ {hero.rating.toFixed(1)}</span> : null}
              {hype && <span style={{ color: "#ff8a4c" }}>{hype.score.toFixed(1)} HYPE · {hype.votes}</span>}
              <span>{hero.type === "movie" ? "Peli" : "Serie"}{hero.year ? ` · ${hero.year}` : ""}{hero.seasons ? ` · ${hero.seasons} temporada${hero.seasons === 1 ? "" : "s"}` : ""}</span>
            </div>
            {hero.overview && <p>{hero.overview}</p>}
            <div style={{ display: "flex", gap: 12 }}>
              {on?.href ? <a className="d-btn light" href={on.href} target="_blank" rel="noopener noreferrer"><ProviderBadge p={on.p} size={24} />Ver en {on.p.name} ↗</a>
                : !inRadar(hero) && <button className="tap d-btn fire" onClick={() => addToRadar(hero, hero.where.stream)}><span style={{ width: 18, height: 18, display: "grid" }}>{I.flame}</span>Me da HYPE</button>}
              <button className="tap d-btn ghost" onClick={() => open(hero)}>Más info</button>
            </div>
          </div>
        )}
        {playing && <span style={{ position: "absolute", right: 48, bottom: 130, zIndex: 3 }}><SoundBtn on={sound} set={setSound} /></span>}
      </div>

      <div className="d-rows">
        {radar.length > 0 && (
          <Row title="Tu radar" action={<button className="tap d-link" onClick={() => tab("radar")}>Ver todo</button>}>
            {radar.map(r => <Card key={keyOf(r)} m={r} onHover={hv} tag={radarStatus(r, avail[keyOf(r)], myPlatforms)} />)}
          </Row>
        )}
        {following.filter(f => !watched[`tv-${f.id}`] || progress[f.id]).length > 0 && (
          <Row title="Sigue viendo" sub="Por dónde vas">
            {following.map(f => {
              const p = progress[f.id], total = f.seasonList?.reduce((a, s) => a + s.episodes, 0) || 1;
              const idx = f.seasonList?.findIndex(s => s.n === p?.s) ?? 0;
              const done = (f.seasonList?.slice(0, Math.max(0, idx)).reduce((a, s) => a + s.episodes, 0) ?? 0) + (p?.e ?? 0);
              return (
                <div key={f.id} className="d-card d-wide" onClick={() => open(f)} onMouseEnter={e => hv.enter(f, e.currentTarget)} onMouseLeave={hv.leave}>
                  {f.backdrop ? <img src={IMG(f.backdrop, "w780") ?? undefined} alt="" /> : <div style={{ position: "absolute", inset: 0, background: "var(--raised)" }} />}
                  <span className="d-wide-title">{f.title}<small>T{p?.s ?? 1} · E{(p?.e ?? 0) + 1}</small></span>
                  <span className="d-progress"><span style={{ width: `${(done / total) * 100}%` }} /></span>
                </div>
              );
            })}
          </Row>
        )}
        {myPlatforms.length > 0 && <Row title="En tus plataformas">{mine ? mine.map(m => <Card key={keyOf(m)} m={m} onHover={hv} />) : <Skel />}</Row>}
        <div className="d-top"><TopHype /></div>
        <Row title="Lo que más hype da esta semana">{trend ? trend.map(m => <Card key={keyOf(m)} m={m} onHover={hv} />) : <Skel />}</Row>
      </div>
      {hv.h && <Preview h={hv.h} close={() => hv.setH(null)} />}
    </div>
  );
}
const Skel = () => <>{Array.from({ length: 7 }).map((_, i) => <div key={i} className="skel" style={{ width: 168, aspectRatio: "2 / 3", flexShrink: 0 }} />)}</>;

// ─── ¿Qué vemos? ────────────────────────────────────────────────────────────
const MOODS = [
  { key: "reir", label: "Reírme", color: "#f59e0b", movie: [35], tv: [35] },
  { key: "engancharme", label: "Engancharme", color: "#ff5a1f", movie: [53, 80, 9648], tv: [80, 9648, 10759] },
  { key: "miedo", label: "Pasar miedo", color: "#7c3aed", movie: [27], tv: [9648] },
  { key: "llorar", label: "Llorar a gusto", color: "#2a7a9a", movie: [18, 10749], tv: [18] },
  { key: "desconectar", label: "Desconectar", color: "#16a34a", movie: [35, 10751, 99], tv: [35, 10764, 99] },
  { key: "familia", label: "Con peques", color: "#db2777", movie: [16, 10751], tv: [16, 10762] },
];
function DeskQueVemos() {
  const { myPlatforms, platformNames, cloud, user, go } = useHype();
  const hv = useHover();
  const [solo, setSolo] = useState(false);
  const [kind, setKind] = useState<"any" | MediaType>("tv");
  const [mood, setMood] = useState<string | null>(null);
  const [cats, setCats] = useState<string[]>([]);
  const [plats, setPlats] = useState<number[]>(myPlatforms);
  const [ideas, setIdeas] = useState<Media[] | null>(null);
  const [seed, setSeed] = useState(0);

  useEffect(() => {
    if (!solo) return;
    setIdeas(null);
    const t = setTimeout(async () => {
      const types: MediaType[] = kind === "any" ? ["tv", "movie"] : [kind];
      const lists = await Promise.all(types.map(ty => {
        const m = MOODS.find(x => x.key === mood);
        const fromCats = cats.flatMap(k => { const c = catByKey(k); return c ? catGenres(c, ty) ?? [] : []; });
        const genres = fromCats.length ? [...new Set(fromCats)] : m ? m[ty] : undefined;
        return discover({ type: ty, genres, providers: plats.length ? plats : undefined, page: 1 + (seed % 3) }).catch(() => [] as Media[]);
      }));
      setIdeas(shuffle(lists.flat()).slice(0, 24));
    }, 300);
    return () => clearTimeout(t);
  }, [solo, kind, mood, cats, plats, seed]);

  if (!solo) {
    const group = !!cloud && !!user;
    return (
      <div className="d-page d-pad" style={{ paddingTop: 110 }}>
        <h1 className="d-h1">¿Qué vemos hoy?</h1>
        <p className="d-sub">¿Con quién lo ves?</p>
        <div className="d-choose">
          <button className="tap" onClick={() => setSolo(true)} style={{ background: "radial-gradient(120% 90% at 15% 0%, rgba(255,122,47,.55), #1d1411 70%)" }}>
            <span className="d-choose-icon">{I.user}</span><b>Solo yo</b><span>Dime de qué humor estás y te doy ideas de tus plataformas.</span>
          </button>
          <button className="tap" onClick={() => go(group ? "noche-crear" : "cuenta")} style={{ background: "radial-gradient(120% 90% at 15% 0%, rgba(124,58,237,.55), #1d1411 70%)" }}>
            <span className="d-choose-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="9" cy="8.5" r="3.2" /><circle cx="17" cy="9.5" r="2.6" /><path d="M2.5 20c.9-3.2 3.4-5 6.5-5s5.6 1.8 6.5 5" /><path d="M15.5 14.6c2.6-.3 4.9 1.2 5.8 4.4" /></svg></span>
            <b>En grupo</b><span>{group ? "En pareja, en familia o con la cuadrilla: deslizáis a la vez y os decimos en cuál coincidís." : "Necesitas una cuenta para elegir en grupo."}</span>
          </button>
        </div>
      </div>
    );
  }
  const catList = kind === "any" ? CATEGORIES : catFor(kind);
  return (
    <div className="d-page d-pad" style={{ paddingTop: 100 }}>
      <div className="d-qv">
        <aside>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
            <h1 className="d-h1" style={{ fontSize: 30 }}>¿Qué vemos hoy?</h1>
            <button className="tap d-link" onClick={() => setSolo(false)}>¿Con quién?</button>
          </div>
          <div className="d-seg">{([["tv", "Una serie"], ["movie", "Una peli"], ["any", "Sorpréndeme"]] as const).map(([k, l]) => <button key={k} className="tap" aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>)}</div>
          <h2 className="label">¿De qué humor estás?</h2>
          <div className="d-moods">{MOODS.map(m => <button key={m.key} className="tap" aria-pressed={mood === m.key} onClick={() => setMood(mood === m.key ? null : m.key)} style={{ background: `linear-gradient(150deg, ${m.color}${mood === m.key ? "" : "55"}, #1d1411 85%)` }}>{m.label}</button>)}</div>
          <h2 className="label">¿Qué te apetece?</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{catList.map(c => { const on = cats.includes(c.key); return <button key={c.key} className={`tap chip${on ? " on" : ""}`} aria-pressed={on} onClick={() => setCats(on ? cats.filter(x => x !== c.key) : [...cats, c.key])}>{c.es}</button>; })}</div>
          {myPlatforms.length > 0 && <>
            <h2 className="label">¿Dónde?</h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>{myPlatforms.map(id => { const on = plats.includes(id); return <button key={id} className="tap" aria-pressed={on} aria-label={platformNames[id]} title={platformNames[id]} onClick={() => setPlats(on ? plats.filter(x => x !== id) : [...plats, id])} style={{ opacity: on ? 1 : 0.3, borderRadius: 12, outline: on ? "2px solid var(--flash)" : "none", outlineOffset: 2 }}><ProviderBadge p={{ id, name: platformNames[id] ?? "" }} size={44} /></button>; })}</div>
          </>}
        </aside>
        <section>
          <div className="d-row-head"><h2>Para ti, hoy</h2><span className="muted">Cambian al momento con los filtros</span><button className="tap d-link" style={{ marginLeft: "auto" }} onClick={() => setSeed(s => s + 1)}>Otras ideas ↻</button></div>
          <div className="d-grid">
            {ideas === null ? Array.from({ length: 12 }).map((_, i) => <div key={i} className="skel" style={{ aspectRatio: "2 / 3" }} />)
              : !ideas.length ? <div className="muted" style={{ gridColumn: "1 / -1", padding: 30 }}>No hay nada con estos filtros. Quita alguno.</div>
              : ideas.map(m => <Card key={keyOf(m)} m={m} onHover={hv} width={0} />)}
          </div>
        </section>
      </div>
      {hv.h && <Preview h={hv.h} close={() => hv.setH(null)} />}
    </div>
  );
}

// ─── Ficha (ventana encima) ─────────────────────────────────────────────────
function DeskFicha() {
  const { current, back, inRadar, addToRadar, removeFromRadar, myPlatforms, notify, watched } = useHype();
  const [d, setD] = useState<Detail | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [sound, setSound] = useState(false);
  const hype = useHypeScore(current, refresh);
  useEffect(() => { if (current) { setD(null); setPlaying(false); details(current.type, current.id).then(setD).catch(() => {}); } }, [current]);
  useEffect(() => { if (!d?.trailer) return; const t = setTimeout(() => setPlaying(true), 1500); return () => clearTimeout(t); }, [d?.trailer]);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && back(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [back]);
  const on = useWatchOn(d);
  if (!current) return null;
  const m = d ?? current;
  const saved = inRadar(m), seen = !!watched[keyOf(m)];
  const stream = d ? [...cleanProviders(d.where.stream)].sort((a, b) => Number(myPlatforms.includes(b.id)) - Number(myPlatforms.includes(a.id))) : [];
  const toggle = () => { if (saved) { removeFromRadar(m); notify({ title: "Quitada del radar" }); } else addToRadar(m, d?.where.stream ?? []); };
  return (
    <div className="d-modal" onClick={back} role="dialog" aria-modal="true" aria-label={m.title}>
      <div className="d-modal-box app" onClick={e => e.stopPropagation()}>
        <div className="d-fhero">
          {m.backdrop && <img src={IMG(m.backdrop, "w1280") ?? undefined} alt="" style={{ opacity: playing ? 0 : 1 }} />}
          {playing && d?.trailer && <Trailer id={d.trailer} sound={sound} />}
          <div className="d-fhero-shade" />
          <button className="tap d-round d-close" onClick={back} aria-label="Cerrar"><span style={{ width: 18, height: 18, display: "grid" }}>{I.close}</span></button>
          <div className="d-fhero-text">
            <h1>{m.title}</h1>
            {on?.href && <a className="d-btn light" href={on.href} target="_blank" rel="noopener noreferrer"><ProviderBadge p={on.p} size={22} />Ver en {on.p.name} ↗</a>}
          </div>
          {playing && <span style={{ position: "absolute", right: 36, bottom: 32, zIndex: 3 }}><SoundBtn on={sound} set={setSound} /></span>}
        </div>
        <div className="d-fbody">
          <div style={{ maxWidth: 560 }}>
            <SeenCard d={d} m={m} onPublished={() => setRefresh(r => r + 1)}
              hypeButton={<button className={`tap btn ${saved ? "ghost" : "primary"}`} onClick={toggle} aria-pressed={saved} style={{ minHeight: 52, padding: "0 14px" }}><span style={{ width: 18, height: 18, display: "grid" }}>{saved ? I.check : I.flame}</span>{saved ? "En tu radar" : "Me da HYPE"}</button>}
              circles={<><AddToList m={m} circle /><PlanButton m={m} /></>} />
          </div>
          <div className="d-fcols">
            <div>
              <div className="d-meta" style={{ margin: "0 0 10px" }}>
                {m.rating ? <span style={{ color: "var(--flash)" }}>★ {m.rating.toFixed(1)}</span> : null}
                {hype && <span style={{ color: "#ff8a4c" }}>{hype.score.toFixed(1)} HYPE · {hype.votes}</span>}
                <span>{m.type === "movie" ? "Peli" : "Serie"}{m.year ? ` · ${m.year}` : ""}{d?.runtime && m.type === "movie" ? ` · ${Math.floor(d.runtime / 60)} h ${d.runtime % 60} min` : ""}{d?.seasons ? ` · ${d.seasons} temporada${d.seasons === 1 ? "" : "s"}` : ""}</span>
              </div>
              {m.overview && <p style={{ margin: 0, fontSize: 15.5, lineHeight: 1.6, color: "var(--mid)" }}>{m.overview}</p>}
            </div>
            <div style={{ fontSize: 13.5, lineHeight: 1.7, color: "var(--mid)" }}>
              {d && d.cast.length > 0 && <div><b style={{ color: "var(--ink)" }}>Reparto:</b> {d.cast.join(", ")}</div>}
              {d && d.genres.length > 0 && <div><b style={{ color: "var(--ink)" }}>Géneros:</b> {d.genres.join(", ")}</div>}
            </div>
          </div>
          {!seen && d && d.type === "tv" && (d.seasonList?.length ?? 0) > 0 && <div style={{ maxWidth: 640 }}><PorDondeVas d={d} /></div>}
          <h2 className="h2" style={{ margin: "26px 0 6px" }}>Dónde verla</h2>
          {!d ? <div className="skel" style={{ height: 90 }} /> : stream.length ? stream.map(p => <ProviderRow key={p.id} p={p} mine={myPlatforms.includes(p.id)} href={providerLink(p, m.title)} />)
            : <div className="muted" style={{ fontSize: 14 }}>Aún no se puede ver en streaming en España. {saved ? "Te avisamos cuando llegue." : "Añádela a tu radar y te avisamos cuando llegue."}</div>}
          <OpinionesPreview m={m} refresh={refresh} />
        </div>
      </div>
    </div>
  );
}

// ─── Entrar (login, registro y plataformas) ─────────────────────────────────
function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="d-auth">
      <div className="d-auth-text">
        <Logo size={64} />
        <h1>Que no se te escape ni un estreno<span style={{ color: "var(--fire)" }}>.</span></h1>
        <p>Guarda lo que te da hype, te avisamos cuando llega a tus plataformas, y decidid juntos qué ver esta noche.</p>
        <p className="muted" style={{ fontSize: 14 }}>Es la misma cuenta que en el móvil: entra con tu correo y lo tendrás todo.</p>
      </div>
      <div className="d-auth-box app">{children}</div>
    </div>
  );
}

// ─── Barra de arriba ────────────────────────────────────────────────────────
function TopNav({ base }: { base: Screen }) {
  const { tab, go, inbox, avatar, publicName, user } = useHype();
  const unread = inbox.filter(x => !x.read).length;
  const [solid, setSolid] = useState(false);
  useEffect(() => { const s = () => setSolid(scrollY > 40); addEventListener("scroll", s); return () => removeEventListener("scroll", s); }, []);
  const name = publicName ?? user?.email?.split("@")[0] ?? "Tú";
  return (
    <header className={`d-nav${solid ? " solid" : ""}`}>
      <button className="tap" onClick={() => tab("inicio")} aria-label="Inicio"><Logo size={24} /></button>
      <nav>{NAV.map(([s, l]) => <button key={s} className="tap" aria-current={base === s ? "page" : undefined} onClick={() => tab(s)}>{l}</button>)}</nav>
      <div className="d-nav-right">
        <button className="tap d-search" onClick={() => tab("buscar")}><span style={{ width: 16, height: 16, display: "grid" }}>{I.search}</span>Series, pelis…</button>
        <button className="tap d-bell" onClick={() => go("avisos")} aria-label={unread ? `Avisos, ${unread} sin leer` : "Avisos"}>
          <span style={{ width: 22, height: 22, display: "grid" }}>{I.bell}</span>{unread > 0 && <span className="d-badge">{unread > 9 ? "9+" : unread}</span>}
        </button>
        <button className="tap" onClick={() => tab("ajustes")} aria-label="Tú" title="Tú" style={{ borderRadius: "50%", outline: base === "ajustes" ? "2px solid var(--fire)" : "none", outlineOffset: 2 }}>
          <Avatar name={name} hue={[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360} src={avatar} size={36} />
        </button>
      </div>
    </header>
  );
}

// ─── La app ─────────────────────────────────────────────────────────────────
export function DesktopApp() {
  const { screen, authReady, onboarded, isCloud, user } = useHype();
  const baseRef = useRef<Screen>("inicio");
  if (screen !== "detalle") baseRef.current = screen;
  const base = baseRef.current;
  useEffect(() => { if (screen !== "detalle") scrollTo(0, 0); }, [screen]);
  const Mobile = useMemo(() => SCREENS[base], [base]);

  if (!authReady) return <div className="d-splash"><Logo size={56} /></div>;
  const needsAuth = AUTH.includes(screen) || (isCloud && !user) || !onboarded;
  if (needsAuth) {
    const Auth = SCREENS[AUTH.includes(screen) ? screen : "bienvenida"];
    return <AuthShell><Auth /><Banner framed={false} /></AuthShell>;
  }
  return (
    <div className="d-root">
      <TopNav base={base} />
      {base === "inicio" ? <DeskInicio /> : base === "quevemos" ? <DeskQueVemos /> : (
        <div className={`d-page d-column${base === "buscar" ? " wide" : ""}`}>
          <div className="app d-mobile"><main key={base} style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}><Mobile /></main></div>
        </div>
      )}
      {screen === "detalle" && <DeskFicha />}
      <div className="d-toasts"><Banner framed={false} /></div>
    </div>
  );
}
