import { tr } from "../i18n";
import { useEffect, useRef, useState } from "react";
import { IMG, discover, trending, whereToWatch } from "../api";
import { keyOf, useHype, useKeep } from "../store";
import type { Media, MediaType, Provider } from "../types";
import { shuffle } from "../util";
import { catByKey, catGenres, catName } from "../genres";
import { NO_FILTERS, RUNTIMES, YEARS, type Filters } from "../lib/filters";
import { FilterList, discoverFilters, filterSections, platformsSection } from "../components/Filters";
import { DemoNote, Header, I, Poster, ProviderBadge } from "../components/ui";
import { radarStatus } from "./Home";
import { Sheet, useFriends } from "../components/People";
import { Avatar } from "./Social";

// ─── ¿Qué vemos? ────────────────────────────────────────────────────────────

const MOODS: { key: string; label: string; color: string; icon: string; movie: number[]; tv: number[] }[] = [
  { key: "reir", label: tr("Reírme"), color: "#f59e0b", icon: "M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01", movie: [35], tv: [35] },
  { key: "engancharme", label: tr("Engancharme"), color: "#ff5a1f", icon: "M13 2L4 14h7l-1 8 9-12h-7z", movie: [53, 80, 9648], tv: [80, 9648, 10759] },
  { key: "miedo", label: tr("Pasar miedo"), color: "#7c3aed", icon: "M12 3a7 7 0 0 0-7 7v10l2.5-2 2 2 2.5-2 2.5 2 2-2L19 20V10a7 7 0 0 0-7-7zM9 10h.01M15 10h.01", movie: [27], tv: [9648] },
  { key: "llorar", label: tr("Llorar a gusto"), color: "#2a7a9a", icon: "M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z", movie: [18, 10749], tv: [18] },
  { key: "desconectar", label: tr("Desconectar"), color: "#16a34a", icon: "M3 12h4l3-8 4 16 3-8h4", movie: [35, 10751, 99], tv: [35, 10764, 99] },
  { key: "familia", label: tr("Con peques"), color: "#db2777", icon: "M12 21s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z", movie: [16, 10751], tv: [16, 10762] },
];
type Kind = MediaType | "any";

export function QueVemos() {
  const { myPlatforms, platformNames, open, inRadar, addToRadar, go, cloud, user } = useHype();
  const [solo, setSolo] = useKeep("qv:solo", false);
  const friends = useFriends();
  const [wall, setWall] = useState<Media[]>([]);
  useEffect(() => {
    (myPlatforms.length ? discover({ type: "tv", providers: myPlatforms }) : trending("all")).then(r => setWall(r.filter(m => m.poster).slice(0, 9))).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [kind, setKind] = useKeep<Kind>("qv:kind", "tv");
  const [mood, setMood] = useKeep<string | null>("qv:mood", null);
  const [f, setF] = useKeep<Filters>("qv:f", { ...NO_FILTERS, type: "tv" });
  const cats = f.cats;
  const setCats = (c: string[]) => setF({ ...f, cats: c });
  const [afinar, setAfinar] = useState(false);
  const [plats, setPlats] = useKeep<number[]>("qv:plats", myPlatforms);
  const [ideas, setIdeas] = useKeep<Media[] | null>("qv:ideas", null);
  const [i, setI] = useKeep("qv:i", 0);
  const [loading, setLoading] = useState(false);
  const [where, setWhere] = useState<Provider[] | null>(null);
  const [type, setType] = useKeep<MediaType>("qv:type", "tv");
  const [drag, setDrag] = useState(0);
  const [fly, setFly] = useState<0 | 1 | -1>(0);
  const startX = useRef<number | null>(null);

  const ask = async (over?: { mood?: string | null; cats?: string[]; plats?: number[]; f?: Filters }) => {
    const md = over && "mood" in over ? over.mood : mood, ff = over?.f ?? { ...f, cats: over?.cats ?? cats }, ps = over?.plats ?? plats;
    setLoading(true);
    const t: MediaType = kind === "any" ? (Math.random() < 0.5 ? "tv" : "movie") : kind;
    setType(t);
    const m = MOODS.find(x => x.key === md);
    const df = discoverFilters(ff, t);
    const genres = df.genres ?? (m ? m[t] : undefined);
    const base = { type: t, genres, providers: ps.length ? ps : undefined, yearFrom: df.yearFrom, yearTo: df.yearTo, minRating: df.minRating, maxRuntime: df.maxRuntime };
    try {
      let res = await discover({ ...base, page: 1 + Math.floor(Math.random() * 3) });
      if (res.length < 5) res = await discover({ ...base, page: 1 });
      setIdeas(shuffle(res));
      setI(0);
    } catch { setIdeas([]); }
    setLoading(false);
  };

  const idea = ideas?.[i];
  useEffect(() => {
    setWhere(null);
    if (idea) whereToWatch(idea.type, idea.id).then(w => setWhere(w.stream)).catch(() => setWhere([]));
  }, [idea]);
  const ownWhere = where?.filter(p => myPlatforms.includes(p.id)) ?? [];

  // ─── Resultado en cartas ──────────────────────────────────────────────────
  if (ideas) {
    // La carta sale volando hacia un lado y entra la siguiente
    const throwCard = (dir: 1 | -1) => {
      if (fly || !idea) return;
      if (dir === 1 && !inRadar(idea)) addToRadar(idea, where ?? []);
      setFly(dir);
      setTimeout(() => { setFly(0); setDrag(0); setI(n => n + 1); }, 320);
    };
    const next = () => throwCard(-1);
    const hype = () => throwCard(1);
    const chips: { label: string; remove: () => void }[] = [
      { label: type === "tv" ? tr("Serie") : tr("Peli"), remove: () => {} },
      ...(mood ? [{ label: MOODS.find(m => m.key === mood)!.label, remove: () => { setMood(null); ask({ mood: null }); } }] : []),
      ...cats.map(k => ({ label: catName(catByKey(k)) || k, remove: () => { const c = cats.filter(x => x !== k); setCats(c); ask({ cats: c }); } })),
      ...(f.years ? [{ label: YEARS.find(y => y.key === f.years)?.label ?? "", remove: () => { const nf = { ...f, years: null }; setF(nf); ask({ f: nf }); } }] : []),
      ...(f.minRating ? [{ label: `★ ${f.minRating}+`, remove: () => { const nf = { ...f, minRating: 0 }; setF(nf); ask({ f: nf }); } }] : []),
      ...(f.maxRuntime && type === "movie" ? [{ label: RUNTIMES.find(r => r.v === f.maxRuntime)?.label ?? "", remove: () => { const nf = { ...f, maxRuntime: 0 }; setF(nf); ask({ f: nf }); } }] : []),
      ...(plats.length && plats.length < myPlatforms.length ? [{ label: plats.map(p => platformNames[p] ?? "").filter(Boolean).slice(0, 2).join(" · "), remove: () => { setPlats(myPlatforms); ask({ plats: myPlatforms }); } }] : []),
    ];
    const end = () => {
      if (startX.current === null) return;
      startX.current = null;
      if (drag > 90) hype(); else if (drag < -90) next(); else { if (Math.abs(drag) < 6 && idea) open(idea); setDrag(0); }
    };
    return (
      <div className="screen">
        <Header title={tr("Para ti, hoy")} right={<button className="tap" onClick={() => setIdeas(null)} style={{ minHeight: 40, font: "800 13px var(--sans)", color: "var(--fire-2)" }}>{tr("Cambiar")}</button>} />
        <div className="hrow chips-row" style={{ gap: 6, flexShrink: 0, paddingBottom: 12 }}>
          {chips.map((c, k) => (
            <span key={c.label + k} className="chip" style={{ display: "inline-flex", alignItems: "center", gap: 6, flexShrink: 0, padding: k === 0 ? "7px 12px" : "7px 8px 7px 12px", fontSize: 12.5 }}>
              {c.label}{k > 0 && <button className="tap" onClick={c.remove} aria-label={tr("Quitar {0}", c.label)} style={{ width: 18, height: 18, display: "grid", placeItems: "center", opacity: 0.6 }}><span style={{ width: 11, height: 11, display: "grid" }}>{I.close}</span></button>}
            </span>
          ))}
        </div>
        <div style={{ flex: 1, minHeight: 0, position: "relative", margin: "0 20px" }}>
          {!idea ? (
            <div style={{ height: "100%", display: "grid", placeItems: "center", textAlign: "center", padding: 20 }}>
              <div>
                <div className="h2" style={{ fontSize: 18 }}>{ideas.length ? tr("Se acabaron las ideas") : tr("No hemos encontrado nada")}</div>
                <p className="muted" style={{ fontSize: 14, margin: "8px 0 16px" }}>{tr("Quita algún filtro de arriba o pide otra tanda.")}</p>
                <button className="tap btn ghost" onClick={() => ask()}>{tr("Otra tanda")}</button>
              </div>
            </div>
          ) : (
            <>
              <div aria-hidden style={{ position: "absolute", inset: "22px 22px 4px", borderRadius: 26, background: "#2a1c17", transform: "rotate(4deg)" }} />
              <div aria-hidden style={{ position: "absolute", inset: "10px 12px 8px", borderRadius: 26, background: "#241713", transform: "rotate(-3deg)" }} />
              <div key={keyOf(idea)} className="card-in"
                onPointerDown={e => { startX.current = e.clientX; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); }}
                onPointerMove={e => { if (startX.current !== null) setDrag(e.clientX - startX.current); }}
                onPointerUp={end} onPointerCancel={() => { startX.current = null; setDrag(0); }}
                style={{ position: "absolute", inset: "0 0 12px", borderRadius: 26, overflow: "hidden", background: "#1d1411", boxShadow: "0 24px 50px rgba(0,0,0,.5)", touchAction: "pan-y",
                  transform: fly ? `translateX(${fly * 520}px) rotate(${fly * 28}deg)` : `translateX(${drag}px) rotate(${drag / 22}deg)`,
                  opacity: fly ? 0 : 1, transition: fly ? "transform .32s cubic-bezier(.4,0,1,1), opacity .32s" : startX.current === null ? "transform .25s" : "none" }}>
                {(idea.backdrop || idea.poster) && <img src={IMG(idea.poster ?? idea.backdrop, "w780") ?? undefined} alt="" draggable={false} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}
                <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(18,12,10,.1) 30%, rgba(18,12,10,.92) 78%)" }} />
                {(drag > 30 || fly === 1) && <span style={{ position: "absolute", top: 24, left: 20, padding: "6px 12px", borderRadius: 10, border: "3px solid var(--fire)", color: "var(--fire)", font: "900 18px var(--display)", transform: "rotate(-12deg)", opacity: fly === 1 ? 1 : Math.min(1, drag / 90) }}>HYPE</span>}
                {(drag < -30 || fly === -1) && <span style={{ position: "absolute", top: 24, right: 20, padding: "6px 12px", borderRadius: 10, border: "3px solid #fff3ec", color: "#fff3ec", font: "900 18px var(--display)", transform: "rotate(12deg)", opacity: fly === -1 ? 1 : Math.min(1, -drag / 90) }}>{tr("OTRA")}</span>}
                <div style={{ position: "absolute", top: 14, left: 14, right: 14, display: "flex", justifyContent: "space-between", gap: 8 }}>
                  {where === null ? <span /> : ownWhere.length
                    ? <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 10px 4px 4px", borderRadius: 999, background: "var(--flash)", color: "var(--on-flash)", font: "800 11.5px var(--sans)" }}><ProviderBadge p={ownWhere[0]} size={22} />{tr("En tu")} {ownWhere[0].name}</span>
                    : where.length ? <span style={{ padding: "6px 10px", borderRadius: 999, background: "rgba(18,12,10,.65)", font: "800 11.5px var(--sans)" }}>{tr("En")} {where[0].name}</span> : <span />}
                  {idea.rating ? <span style={{ padding: "6px 10px", borderRadius: 999, background: "rgba(18,12,10,.65)", font: "800 11.5px var(--sans)" }}>★ {idea.rating.toFixed(1)}</span> : null}
                </div>
                <div style={{ position: "absolute", left: 20, right: 20, bottom: 20 }}>
                  {inRadar(idea) && <span className="label" style={{ color: "var(--fire-2)" }}>{tr("Ya está en tu radar")}</span>}
                  <div style={{ font: "900 28px/1.05 var(--display)", letterSpacing: "-.05em", marginTop: 4 }}>{idea.title}</div>
                  <div style={{ fontSize: 13, color: "rgba(255,243,236,.8)", marginTop: 6 }}>{idea.type === "movie" ? tr("Peli") : tr("Serie")}{idea.year ? ` · ${idea.year}` : ""}</div>
                  {idea.overview && <p style={{ margin: "10px 0 0", fontSize: 13.5, lineHeight: 1.45, color: "rgba(255,243,236,.85)", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{idea.overview}</p>}
                </div>
              </div>
            </>
          )}
        </div>
        {idea && (
          <>
            <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 18, padding: "12px 0 16px", flexShrink: 0 }}>
              <button className="tap" onClick={next} aria-label={tr("Otra")} style={{ width: 60, height: 60, borderRadius: "50%", border: "1px solid var(--line)", background: "var(--card)", display: "grid", placeItems: "center" }}><span style={{ width: 22, height: 22, display: "grid" }}>{I.close}</span></button>
              <button className="tap" onClick={() => open(idea)} aria-label={tr("Ver la ficha")} style={{ width: 48, height: 48, borderRadius: "50%", border: "1px solid var(--line)", background: "var(--card)", display: "grid", placeItems: "center" }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M12 11v6" /><circle cx="12" cy="7" r="1.3" fill="currentColor" stroke="none" /></svg>
              </button>
              <button className="tap" onClick={hype} aria-label={tr("Me da HYPE")} style={{ width: 68, height: 68, borderRadius: "50%", background: "var(--flame)", display: "grid", placeItems: "center", color: "#fff", boxShadow: "0 10px 26px rgba(255,90,31,.4)" }}><span style={{ width: 28, height: 28, display: "grid" }}>{I.flame}</span></button>
            </div>
          </>
        )}
      </div>
    );
  }

  // ─── Primero: ¿con quién lo ves? ──────────────────────────────────────────
  if (!solo) {
    const big = (title: string, text: string, bg: string, icon: React.ReactNode, onClick: () => void, faces?: React.ReactNode, art?: React.ReactNode) => (
      <button className="tap a-rise qv-half" onClick={onClick} style={{ flex: 1, minHeight: 0, borderRadius: 28, padding: 22, display: "flex", flexDirection: "column", justifyContent: "space-between", textAlign: "left", color: "var(--ink)", background: bg, border: "1px solid var(--line)", position: "relative", overflow: "hidden" }}>
        {art}
        <span style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", position: "relative", zIndex: 1 }}>
          <span style={{ width: 52, height: 52, borderRadius: 16, display: "grid", placeItems: "center", background: "rgba(255,243,236,.12)" }}><span style={{ width: 26, height: 26, display: "grid" }}>{icon}</span></span>
          {faces}
        </span>
        <span style={{ position: "relative", zIndex: 1 }}>
          <span style={{ display: "block", font: "900 30px/1 var(--display)", letterSpacing: "-.05em" }}>{title}</span>
          <span style={{ display: "block", fontSize: 14, color: "var(--mid)", marginTop: 8, lineHeight: 1.4 }}>{text}</span>
        </span>
      </button>
    );
    const group = !!cloud && !!user;
    return (
      <div className="screen">
        <Header title={tr("¿Qué vemos hoy?")} />
        <DemoNote />
        <div className="pad" style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", gap: 14, paddingBottom: 18 }}>
          <p style={{ margin: "0 0 2px", font: "800 22px/1.15 var(--display)", letterSpacing: "-.04em" }}>{tr("¿Con quién lo ves?")}</p>
          {big(tr("Solo yo"), tr("Dime de qué humor estás y te doy ideas de tus plataformas."), "radial-gradient(120% 90% at 15% 0%, rgba(255,122,47,.55), #1d1411 70%)",
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="12" cy="8" r="3.6" /><path d="M4.5 20c1.2-3.6 4-5.4 7.5-5.4s6.3 1.8 7.5 5.4" /></svg>, () => setSolo(true), undefined,
            wall.length > 0 && <><div className="qv-wall" aria-hidden>{wall.map(m => <img key={keyOf(m)} src={IMG(m.poster, "w185") ?? undefined} alt="" />)}</div><div className="qv-shade solo" aria-hidden /></>)}
          {big(tr("En grupo"), group ? tr("En pareja, en familia o con la cuadrilla: deslizáis a la vez y os decimos en cuál coincidís.") : tr("Necesitas una cuenta para elegir en grupo."), "radial-gradient(120% 90% at 15% 0%, rgba(124,58,237,.55), #1d1411 70%)",
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="9" cy="8.5" r="3.2" /><circle cx="17" cy="9.5" r="2.6" /><path d="M2.5 20c.9-3.2 3.4-5 6.5-5s5.6 1.8 6.5 5" /><path d="M15.5 14.6c2.6-.3 4.9 1.2 5.8 4.4" /></svg>,
            () => (group ? go("noche-crear") : go("cuenta")), undefined,
            <><div className="qv-faces" aria-hidden style={{ ["--n" as string]: Math.min(5, friends?.length || 4) } as React.CSSProperties}>
              {(friends?.length ? friends.slice(0, 5) : [null, null, null, null]).map((f, i) => <span key={f?.id ?? i} style={{ ["--i" as string]: i } as React.CSSProperties}>{f ? <Avatar name={f.name} hue={f.hue} src={f.avatar} size={58} /> : <span className="qv-face-ph" />}</span>)}
            </div><div className="qv-shade group" aria-hidden /></>)}
        </div>
      </div>
    );
  }

  // ─── Solo yo: tipo, humor y «Afinar más» ──────────────────────────────────
  const secs = [platformsSection(myPlatforms, platformNames, plats, setPlats), ...filterSections(f, setF, { hideType: true })];
  const resumen = secs.filter(x => x.active).map(x => x.value).join(" · ");
  const nAfinar = secs.filter(x => x.active).length;
  return (
    <div className="screen">
      <header style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 20px 10px", flexShrink: 0 }}>
        <button className="tap icon-btn" onClick={() => setSolo(false)} aria-label={tr("Volver a elegir con quién lo ves")} style={{ border: 0, marginLeft: -10 }}>{I.back}</button>
        <h1 className="h1" style={{ flex: 1 }}>{tr("Solo yo")}</h1>
      </header>
      <DemoNote />
      <div className="scroll pad" style={{ paddingBottom: 14 }}>
        <div role="tablist" aria-label={tr("Qué quieres ver")} style={{ display: "flex", gap: 22, borderBottom: "1px solid var(--line)" }}>
          {([["tv", tr("Una serie")], ["movie", tr("Una peli")], ["any", tr("Me da igual")]] as [Kind, string][]).map(([k, l]) => (
            <button key={k} role="tab" className="tap" aria-selected={kind === k} onClick={() => { setKind(k); setF(x => ({ ...x, type: k === "any" ? "all" : k, maxRuntime: k === "tv" ? 0 : x.maxRuntime, cats: k === "any" ? x.cats : x.cats.filter(c => { const cc = catByKey(c); return cc && catGenres(cc, k); }) })); }}
              style={{ padding: "4px 0 10px", marginBottom: -1, font: "800 14.5px var(--sans)", color: kind === k ? "var(--ink)" : "var(--low)", borderBottom: kind === k ? "2px solid var(--fire)" : "2px solid transparent" }}>{l}</button>
          ))}
        </div>

        <div style={{ margin: "22px 0 18px" }}>
          <div style={{ font: "800 22px/1.15 var(--display)", letterSpacing: "-.04em" }}>{tr("¿Cómo estás hoy?")}</div>
          <div className="muted" style={{ fontSize: 13.5, marginTop: 6 }}>{tr("Elige uno y te damos ideas.")}</div>
        </div>
        <div role="group" aria-label={tr("De qué humor estás")} style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", rowGap: 20 }}>
          {MOODS.map(m => {
            const on = mood === m.key;
            return (
              <button key={m.key} className="tap" aria-pressed={on} onClick={() => setMood(on ? null : m.key)} style={{ display: "grid", justifyItems: "center", gap: 8, color: on ? "var(--ink)" : "var(--mid)" }}>
                <span style={{ width: 74, height: 74, borderRadius: "50%", display: "grid", placeItems: "center", color: on ? "#fff" : m.color, transition: "background .2s, box-shadow .2s",
                  background: on ? `radial-gradient(circle at 35% 30%, ${m.color}, ${m.color}99)` : `${m.color}26`, boxShadow: on ? `0 0 0 3px var(--bg), 0 0 0 5px ${m.color}, 0 12px 30px ${m.color}66` : "none" }}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={m.icon} /></svg>
                </span>
                <span style={{ font: "800 12.5px var(--sans)" }}>{m.label}</span>
              </button>
            );
          })}
        </div>

        <button className="tap" onClick={() => setAfinar(true)} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", marginTop: 26, padding: "14px 16px", borderRadius: 18, background: "var(--card)", border: "1px solid var(--line)", color: "var(--ink)", textAlign: "left" }}>
          <span style={{ position: "relative", width: 38, height: 38, flexShrink: 0, borderRadius: 12, background: "var(--raised)", display: "grid", placeItems: "center" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
            {nAfinar > 0 && <span style={{ position: "absolute", top: -5, right: -5, minWidth: 18, height: 18, borderRadius: 9, background: "var(--fire)", color: "#fff", font: "800 11px/18px var(--sans)", textAlign: "center" }}>{nAfinar}</span>}
          </span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", font: "800 14px var(--sans)" }}>{tr("Afinar más")}</span>
            <span className="muted" style={{ display: "block", marginTop: 3, fontSize: 12.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{resumen || tr("Plataformas, categorías, año, nota…")}</span>
          </span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ color: "var(--low)" }}><path d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>
      <div style={{ padding: "10px 20px 14px", flexShrink: 0 }}>
        <button className="tap btn primary" onClick={() => ask()} disabled={loading} style={{ minHeight: 56, fontSize: 16 }}>
          <span style={{ width: 18, height: 18, display: "grid" }}>{I.dice}</span>{loading ? tr("Buscando…") : tr("Dame ideas")}
        </button>
      </div>
      {afinar && (
        <Sheet title={tr("Afinar más")} onClose={() => setAfinar(false)} footer={
          <div style={{ display: "flex", gap: 10 }}>
            <button className="tap btn ghost" onClick={() => { setF({ ...NO_FILTERS, type: kind === "any" ? "all" : kind }); setPlats(myPlatforms); }} style={{ flex: 1 }}>{tr("Borrar todo")}</button>
            <button className="tap btn primary" onClick={() => setAfinar(false)} style={{ flex: 1.4 }}>{tr("Listo")}</button>
          </div>}>
          <FilterList sections={secs} />
        </Sheet>
      )}
    </div>
  );
}

// ─── Radar ──────────────────────────────────────────────────────────────────

export function Radar() {
  const { radar, avail, myPlatforms, removeFromRadar, open, go, checkRadar } = useHype();
  useEffect(() => { checkRadar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = radar
    .map(r => ({ r, st: radarStatus(r, avail[keyOf(r)], myPlatforms) }))
    .sort((a, b) => Number(b.st.ok) - Number(a.st.ok) || b.r.addedAt - a.r.addedAt);
  const ready = rows.filter(x => x.st.ok).length;

  return (
    <div className="screen">
      <Header title={tr("Tu radar")} right={
        <div style={{ display: "flex", gap: 8 }}>
          <button className="tap icon-btn" onClick={() => go("listas")} aria-label={tr("Tus listas")}>{I.list}</button>
          <button className="tap icon-btn" onClick={() => go("calendario")} aria-label={tr("Calendario de estrenos")}>{I.calendar}</button>
        </div>
      } />
      {radar.length === 0 ? (
        <div style={{ flex: 1, display: "grid", placeItems: "center", padding: "0 34px 40px", textAlign: "center" }}>
          <div>
            <div style={{ width: 84, height: 84, margin: "0 auto 20px", borderRadius: "50%", display: "grid", placeItems: "center", background: "rgba(255,90,31,.14)", color: "var(--fire-2)", boxShadow: "0 0 50px rgba(255,90,31,.25)" }}>
              <span style={{ width: 38, height: 38, display: "grid" }}>{I.flame}</span>
            </div>
            <div className="h2" style={{ fontSize: 20 }}>{tr("Nada en el radar todavía")}</div>
            <p className="muted" style={{ fontSize: 14, margin: "10px 0 20px" }}>{tr("Guarda las series y pelis que te dan hype y te diremos dónde verlas y cuándo llegan.")}</p>
            <button className="tap btn primary" onClick={() => go("buscar")}>{tr("Buscar algo")}</button>
          </div>
        </div>
      ) : (
        <div className="scroll" style={{ padding: "0 20px 14px" }}>
          <div className="label" style={{ marginBottom: 6 }}>{tr("{0} de {1} ya se pueden ver", ready, radar.length)}</div>
          {rows.map(({ r, st }) => (
            <div key={keyOf(r)} style={{ display: "flex", gap: 14, alignItems: "center", padding: "12px 0", borderTop: "1px solid var(--line)" }}>
              <div style={{ width: 56, flexShrink: 0 }}><Poster m={r} width={56} onClick={() => open({ id: r.id, type: r.type, title: r.title, year: r.year, poster: r.poster })} /></div>
              <button className="tap" style={{ flex: 1, minWidth: 0 }} onClick={() => open({ id: r.id, type: r.type, title: r.title, year: r.year, poster: r.poster })}>
                <div style={{ font: "800 15px/1.2 var(--sans)" }}>{r.title}</div>
                <div className="muted" style={{ fontSize: 12, marginTop: 3 }}>{r.type === "movie" ? tr("Peli") : tr("Serie")}{r.year ? ` · ${r.year}` : ""}</div>
                <span style={{ display: "inline-block", marginTop: 7, padding: "4px 8px", borderRadius: 7, font: "800 11px var(--sans)", background: st.ok ? "var(--flash)" : "var(--raised)", color: st.ok ? "var(--on-flash)" : "var(--mid)" }}>{st.text}</span>
              </button>
              <button className="tap" onClick={() => removeFromRadar(r)} aria-label={tr("Quitar {0} del radar", r.title)} style={{ width: 32, height: 32, display: "grid", placeItems: "center", color: "var(--low)" }}>
                <span style={{ width: 16, height: 16, display: "grid" }}>{I.close}</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Tú (ajustes) ───────────────────────────────────────────────────────────
