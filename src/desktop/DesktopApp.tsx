import { tr } from "../i18n";
// HYPE en el ordenador: la misma app (misma cuenta y datos) con pantallas pensadas para pantalla grande.
// En el móvil no se usa nunca.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { IMG, cleanProviders, details, discover, providerLink, trending } from "../api";
import { keyOf, pendingScroll, restoreScroll, useHype } from "../store";
import type { Detail, Media, MediaType, Screen } from "../types";
import { shuffle } from "../util";
import { Banner, I, Logo, ProviderBadge } from "../components/ui";
import { SCREENS } from "../HypeApp";
import { CATEGORIES, catByKey, catFor, catGenres, catName } from "../genres";
import { useFriends } from "../components/People";
import { Avatar, NamePrompt, OpinionesPreview, SeenCard, TopHype, useHypeScore } from "../screens/Social";
import { AddToList, PlanButton } from "../screens/Listas";
import { PorDondeVas } from "../screens/Capitulos";
import { ProviderRow } from "../screens/Detalle";
import { radarStatus } from "../screens/Home";
import { Parecidas, RemindButton, useBecause } from "../screens/Descubrir";
import "./desktop.css";
import { Card, Modal, Preview, Row, Skel, SoundBtn, Trailer, useHover, useWatchOn } from "./common";
import { DeskBuscar, DeskEstrenos, DeskLista, DeskListas, DeskRadar, DeskTu, InboxPop } from "./pages";
import { PosterWall, BigH } from "../components/PosterWall";
import { LangSwitch } from "../components/LangSwitch";
import { Cuenta } from "../screens/Onboarding";

const AUTH: Screen[] = ["bienvenida", "cuenta", "plataformas"];
const NAV: [Screen, string][] = [["inicio", tr("Inicio")], ["buscar", tr("Buscar")], ["quevemos", tr("¿Qué vemos?")], ["radar", tr("Radar")], ["listas", tr("Listas")], ["calendario", tr("Estrenos")]];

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
    setHeroWhy(ready ? tr("Ya en tu plataforma · estaba en tu radar") : tr("Lo que más hype da esta semana"));
    details(pick.type, pick.id).then(setHero).catch(() => {});
  }, [radar, avail, trend]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!hero?.trailer) return;
    const t = setTimeout(() => setPlaying(true), 2000);
    return () => clearTimeout(t);
  }, [hero?.trailer]);
  const on = useWatchOn(hero);
  const hype = useHypeScore(hero, 0);
  const because = useBecause(3);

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
              {hype && <span style={{ color: "#ff8a4c" }}>{hype.score.toFixed(1)} {tr("HYPE ·")} {hype.votes}</span>}
              <span>{hero.type === "movie" ? tr("Peli") : tr("Serie")}{hero.year ? ` · ${hero.year}` : ""}{hero.seasons ? tr(" · {0} temporada{1}", hero.seasons, hero.seasons === 1 ? "" : "s") : ""}</span>
            </div>
            {hero.overview && <p>{hero.overview}</p>}
            <div style={{ display: "flex", gap: 12 }}>
              {on?.href ? <a className="d-btn light" href={on.href} target="_blank" rel="noopener noreferrer"><ProviderBadge p={on.p} size={24} />{tr("Ver en")} {on.p.name} ↗</a>
                : !inRadar(hero) && <button className="tap d-btn fire" onClick={() => addToRadar(hero, hero.where.stream)}><span style={{ width: 18, height: 18, display: "grid" }}>{I.flame}</span>{tr("Me da HYPE")}</button>}
              <button className="tap d-btn ghost" onClick={() => open(hero)}>{tr("Más info")}</button>
            </div>
          </div>
        )}
        {playing && <span style={{ position: "absolute", right: 48, bottom: 130, zIndex: 3 }}><SoundBtn on={sound} set={setSound} /></span>}
      </div>

      <div className="d-rows">
        {radar.length > 0 && (
          <Row title={tr("Tu radar")} action={<button className="tap d-link" onClick={() => tab("radar")}>{tr("Ver todo")}</button>}>
            {radar.map(r => <Card key={keyOf(r)} m={r} onHover={hv} tag={radarStatus(r, avail[keyOf(r)], myPlatforms)} />)}
          </Row>
        )}
        {following.filter(f => !watched[`tv-${f.id}`] || progress[f.id]).length > 0 && (
          <Row title={tr("Sigue viendo")} sub={tr("Por dónde vas")}>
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
        {myPlatforms.length > 0 && <Row title={tr("En tus plataformas")}>{mine ? mine.map(m => <Card key={keyOf(m)} m={m} onHover={hv} />) : <Skel />}</Row>}
        {because.map(r => <Row key={keyOf(r.seed)} title={tr("Porque te gustó «{0}»", r.seed.title)}>{r.items.map(m => <Card key={keyOf(m)} m={m} onHover={hv} />)}</Row>)}
        <div className="d-top"><TopHype /></div>
        <Row title={tr("Lo que más hype da esta semana")}>{trend ? trend.map(m => <Card key={keyOf(m)} m={m} onHover={hv} />) : <Skel />}</Row>
      </div>
      {hv.h && <Preview h={hv.h} close={() => hv.setH(null)} />}
    </div>
  );
}

// ─── ¿Qué vemos? ────────────────────────────────────────────────────────────
const MOODS = [
  { key: "reir", label: tr("Reírme"), color: "#f59e0b", movie: [35], tv: [35] },
  { key: "engancharme", label: tr("Engancharme"), color: "#ff5a1f", movie: [53, 80, 9648], tv: [80, 9648, 10759] },
  { key: "miedo", label: tr("Pasar miedo"), color: "#7c3aed", movie: [27], tv: [9648] },
  { key: "llorar", label: tr("Llorar a gusto"), color: "#2a7a9a", movie: [18, 10749], tv: [18] },
  { key: "desconectar", label: tr("Desconectar"), color: "#16a34a", movie: [35, 10751, 99], tv: [35, 10764, 99] },
  { key: "familia", label: tr("Con peques"), color: "#db2777", movie: [16, 10751], tv: [16, 10762] },
];
function DeskQueVemos() {
  const { myPlatforms, platformNames } = useHype();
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

  if (!solo) return <Chooser onSolo={() => setSolo(true)} />;
  const catList = kind === "any" ? CATEGORIES : catFor(kind);
  return (
    <div className="d-page d-pad" style={{ paddingTop: 100 }}>
      <div className="d-qv">
        <aside>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button className="tap d-round" onClick={() => setSolo(false)} aria-label={tr("Volver a elegir con quién lo ves")}><span style={{ width: 18, height: 18, display: "grid" }}>{I.back}</span></button>
            <h1 className="d-h1" style={{ fontSize: 30 }}>{tr("¿Qué vemos hoy?")}</h1>
          </div>
          <div className="d-seg">{([["tv", tr("Una serie")], ["movie", tr("Una peli")], ["any", tr("Sorpréndeme")]] as const).map(([k, l]) => <button key={k} className="tap" aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>)}</div>
          <h2 className="label">{tr("¿De qué humor estás?")}</h2>
          <div className="d-moods">{MOODS.map(m => <button key={m.key} className="tap" aria-pressed={mood === m.key} onClick={() => setMood(mood === m.key ? null : m.key)} style={{ background: `linear-gradient(150deg, ${m.color}${mood === m.key ? "" : "55"}, #1d1411 85%)` }}>{m.label}</button>)}</div>
          <h2 className="label">{tr("¿Qué te apetece?")}</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{catList.map(c => { const on = cats.includes(c.key); return <button key={c.key} className={`tap chip${on ? " on" : ""}`} aria-pressed={on} onClick={() => setCats(on ? cats.filter(x => x !== c.key) : [...cats, c.key])}>{catName(c)}</button>; })}</div>
          {myPlatforms.length > 0 && <>
            <h2 className="label">{tr("¿Dónde?")}</h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>{myPlatforms.map(id => { const on = plats.includes(id); return <button key={id} className="tap" aria-pressed={on} aria-label={platformNames[id]} title={platformNames[id]} onClick={() => setPlats(on ? plats.filter(x => x !== id) : [...plats, id])} style={{ opacity: on ? 1 : 0.3, borderRadius: 12, outline: on ? "2px solid var(--flash)" : "none", outlineOffset: 2 }}><ProviderBadge p={{ id, name: platformNames[id] ?? "" }} size={44} /></button>; })}</div>
          </>}
        </aside>
        <section>
          <div className="d-row-head"><h2>{tr("Para ti, hoy")}</h2><span className="muted">{tr("Cambian al momento con los filtros")}</span><button className="tap d-link" style={{ marginLeft: "auto" }} onClick={() => setSeed(s => s + 1)}>{tr("Otras ideas ↻")}</button></div>
          <div className="d-grid">
            {ideas === null ? Array.from({ length: 12 }).map((_, i) => <div key={i} className="skel" style={{ aspectRatio: "2 / 3" }} />)
              : !ideas.length ? <div className="muted" style={{ gridColumn: "1 / -1", padding: 30 }}>{tr("No hay nada con estos filtros. Quita alguno.")}</div>
              : ideas.map(m => <Card key={keyOf(m)} m={m} onHover={hv} width={0} />)}
          </div>
        </section>
      </div>
      {hv.h && <Preview h={hv.h} close={() => hv.setH(null)} />}
    </div>
  );
}

/** Primera pantalla de «¿Qué vemos?» en el ordenador: dos mitades a pantalla completa */
function Chooser({ onSolo }: { onSolo: () => void }) {
  const { cloud, user, go, myPlatforms } = useHype();
  const friends = useFriends();
  const [wall, setWall] = useState<Media[]>([]);
  const [groups, setGroups] = useState<{ id: string; name: string; members: string[] }[]>([]);
  useEffect(() => {
    (myPlatforms.length ? discover({ type: "tv", providers: myPlatforms }) : trending("all")).then(r => setWall(r.filter(m => m.poster).slice(0, 12))).catch(() => {});
    cloud?.from("friend_groups").select("id,name,members").order("created_at").then(({ data }) => setGroups((data as any[]) ?? []));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const group = !!cloud && !!user;
  const startGroup = (sel?: string[]) => { if (sel) sessionStorage.setItem("hype:noche-sel", JSON.stringify(sel)); go(group ? "noche-crear" : "cuenta"); };
  const F = friends ?? [];
  return (
    <div className="d-split2">
      <button className="tap d-half solo" onClick={onSolo}>
        <div className="d-wall" aria-hidden>{wall.map(m => <img key={keyOf(m)} src={IMG(m.poster, "w342") ?? undefined} alt="" />)}</div>
        <div className="d-half-in">
          <span className="d-kicker">{tr("Para ti")}</span>
          <b>{tr("Solo yo")}</b>
          <span className="d-half-text">{tr("Dime de qué humor estás y qué te apetece, y te enseño ideas de tus plataformas al momento.")}</span>
          <span className="d-btn light">{tr("Elegir yo →")}</span>
        </div>
      </button>
      <div className="d-half group" role="button" tabIndex={0} onClick={() => startGroup()} onKeyDown={e => e.key === "Enter" && startGroup()}>
        <div className="d-faces" aria-hidden style={{ ["--n" as string]: Math.min(7, F.length || 5) } as React.CSSProperties}>
          {F.slice(0, 7).map((f, i) => <span key={f.id} style={{ ["--i" as string]: i } as React.CSSProperties}><Avatar name={f.name} hue={f.hue} src={f.avatar} size={84} /></span>)}
          {!F.length && [0, 1, 2, 3, 4].map(i => <span key={i} style={{ ["--i" as string]: i } as React.CSSProperties}><span className="d-face-ph" /></span>)}
        </div>
        <div className="d-half-in">
          <span className="d-kicker">{tr("Esta noche")}</span>
          <b>{tr("En grupo")}</b>
          <span className="d-half-text">{group ? tr("En pareja, en familia o con la cuadrilla: cada uno desliza en su móvil u ordenador y os decimos en cuál coincidís.") : tr("Necesitas una cuenta para elegir en grupo.")}</span>
          {groups.length > 0 && (
            <span className="d-quick" onClick={e => e.stopPropagation()}>
              {groups.map(g => <button key={g.id} className="tap chip" onClick={() => startGroup(g.members)}>{g.name}</button>)}
            </span>
          )}
          <span className="d-btn fire">{tr("Montar la noche →")}</span>
        </div>
      </div>
    </div>
  );
}

// ─── Ficha (ventana encima) ─────────────────────────────────────────────────
function DeskFicha() {
  const { current, back, inRadar, addToRadar, removeFromRadar, myPlatforms, notify, watched, setPersonId, go } = useHype();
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
  const toggle = () => { if (saved) { removeFromRadar(m); notify({ title: tr("Quitada del radar") }); } else addToRadar(m, d?.where.stream ?? []); };
  return (
    <div className="d-modal" onClick={back} role="dialog" aria-modal="true" aria-label={m.title}>
      <div className="d-modal-box app" onClick={e => e.stopPropagation()}>
        <div className="d-fhero">
          {m.backdrop && <img src={IMG(m.backdrop, "w1280") ?? undefined} alt="" style={{ opacity: playing ? 0 : 1 }} />}
          {playing && d?.trailer && <Trailer id={d.trailer} sound={sound} />}
          <div className="d-fhero-shade" />
          <button className="tap d-round d-close" onClick={back} aria-label={tr("Cerrar")}><span style={{ width: 18, height: 18, display: "grid" }}>{I.close}</span></button>
          <div className="d-fhero-text">
            <h1>{m.title}</h1>
            {on?.href && <a className="d-btn light" href={on.href} target="_blank" rel="noopener noreferrer"><ProviderBadge p={on.p} size={22} />{tr("Ver en")} {on.p.name} ↗</a>}
          </div>
          {playing && <span style={{ position: "absolute", right: 36, bottom: 32, zIndex: 3 }}><SoundBtn on={sound} set={setSound} /></span>}
        </div>
        <div className="d-fbody">
          <div style={{ maxWidth: 560 }}>
            <SeenCard d={d} m={m} onPublished={() => setRefresh(r => r + 1)}
              hypeButton={<button className={`tap btn ${saved ? "ghost" : "primary"}`} onClick={toggle} aria-pressed={saved} style={{ minHeight: 52, padding: "0 14px" }}><span style={{ width: 18, height: 18, display: "grid" }}>{saved ? I.check : I.flame}</span>{saved ? tr("En tu radar") : tr("Me da HYPE")}</button>}
              circles={<><AddToList m={m} circle /><PlanButton m={m} /></>} />
          </div>
          <div className="d-fcols">
            <div>
              <div className="d-meta" style={{ margin: "0 0 10px" }}>
                {m.rating ? <span style={{ color: "var(--flash)" }}>★ {m.rating.toFixed(1)}</span> : null}
                {hype && <span style={{ color: "#ff8a4c" }}>{hype.score.toFixed(1)} {tr("HYPE ·")} {hype.votes}</span>}
                <span>{m.type === "movie" ? tr("Peli") : tr("Serie")}{m.year ? ` · ${m.year}` : ""}{d?.runtime && m.type === "movie" ? tr(" · {0} h {1} min", Math.floor(d.runtime / 60), d.runtime % 60) : ""}{d?.seasons ? tr(" · {0} temporada{1}", d.seasons, d.seasons === 1 ? "" : "s") : ""}</span>
              </div>
              {m.overview && <p style={{ margin: 0, fontSize: 15.5, lineHeight: 1.6, color: "var(--mid)" }}>{m.overview}</p>}
            </div>
            <div style={{ fontSize: 13.5, lineHeight: 1.7, color: "var(--mid)" }}>
              {d && (d.directors?.length ?? 0) > 0 && <div><b style={{ color: "var(--ink)" }}>{d.type === "tv" ? tr("Creación") : tr("Dirección")}:</b> {d.directors!.map((p, i) => <span key={p.id}>{i ? ", " : ""}<button className="tap d-plink" onClick={() => { setPersonId(p.id); go("persona"); }}>{p.name}</button></span>)}</div>}
              {d && d.cast.length > 0 && <div><b style={{ color: "var(--ink)" }}>{tr("Reparto:")}</b> {(d.castPeople?.length ? d.castPeople : d.cast.map((n, i) => ({ id: -i, name: n }))).map((p, i) => <span key={p.id}>{i ? ", " : ""}{p.id > 0 ? <button className="tap d-plink" onClick={() => { setPersonId(p.id); go("persona"); }}>{p.name}</button> : p.name}</span>)}</div>}
              {d && d.genres.length > 0 && <div><b style={{ color: "var(--ink)" }}>{tr("Géneros:")}</b> {d.genres.join(", ")}</div>}
            </div>
          </div>
          {!seen && <div style={{ maxWidth: 560 }}><RemindButton d={d} /></div>}
          {!seen && d && d.type === "tv" && (d.seasonList?.length ?? 0) > 0 && <div style={{ maxWidth: 640 }}><PorDondeVas d={d} /></div>}
          <h2 className="h2" style={{ margin: "26px 0 6px" }}>{tr("Dónde verla")}</h2>
          {!d ? <div className="skel" style={{ height: 90 }} /> : stream.length ? stream.map(p => <ProviderRow key={p.id} p={p} mine={myPlatforms.includes(p.id)} href={providerLink(p, m.title)} />)
            : <div className="muted" style={{ fontSize: 14 }}>{tr("Aún no se puede ver en streaming en España.")} {saved ? tr("Te avisamos cuando llegue.") : tr("Añádela a tu radar y te avisamos cuando llegue.")}</div>}
          <OpinionesPreview m={m} refresh={refresh} />
          <div className="d-parecidas"><Parecidas m={m} /></div>
        </div>
      </div>
    </div>
  );
}

// ─── Entrar (login, registro y plataformas) ─────────────────────────────────
function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="d-auth">
      <div className="d-auth-art">
        <PosterWall cols={5} />
        <div className="d-auth-shade" aria-hidden />
        <div className="d-auth-text">
          <BigH size={120} />
          <h1>{tr("Lo que te da hype,")}<br />{tr("cuando llega.")}</h1>
          <p>{tr("Guarda las series y pelis que esperas. Te avisamos el día que salen en tus plataformas.")}</p>
        </div>
      </div>
      <div className="d-auth-side" style={{ position: "relative" }}>
        <LangSwitch style={{ position: "absolute", top: 24, right: 24 }} />
        <div className="d-auth-box app">{children}</div>
      </div>
    </div>
  );
}

/** Al abrir HYPE en el ordenador: la H se enciende y aparece tu Inicio. Un clic la salta. */
function Intro() {
  const [on, setOn] = useState(() => { try { return !sessionStorage.getItem("hype:intro"); } catch { return false; } });
  const [row, setRow] = useState<string[]>([]);
  useEffect(() => {
    if (!on) return;
    try { sessionStorage.setItem("hype:intro", "1"); } catch { /* sin almacenamiento */ }
    trending("all").then(r => setRow(r.filter(m => m.backdrop).slice(0, 7).map(m => IMG(m.backdrop, "w342") ?? ""))).catch(() => {});
    const t = setTimeout(() => setOn(false), 1800);
    return () => clearTimeout(t);
  }, [on]);
  if (!on) return null;
  return (
    <div className="intro" onClick={() => setOn(false)} role="presentation">
      <BigH size={150} />
      <div className="intro-row" aria-hidden>{row.map((src, i) => <span key={i} style={{ backgroundImage: `url(${src})`, animationDelay: `${0.1 + i * 0.05}s` }} />)}</div>
    </div>
  );
}

// ─── Barra de arriba ────────────────────────────────────────────────────────
function TopNav({ base }: { base: Screen }) {
  const { tab, go, inbox, requests, avatar, publicName, user } = useHype();
  const unread = inbox.filter(x => !x.read).length + requests.length;
  const [solid, setSolid] = useState(false);
  useEffect(() => { const s = () => setSolid(scrollY > 40); addEventListener("scroll", s); return () => removeEventListener("scroll", s); }, []);
  const name = publicName ?? user?.email?.split("@")[0] ?? tr("Tú");
  return (
    <header className={`d-nav${solid ? " solid" : ""}`}>
      <button className="tap" onClick={() => tab("inicio")} aria-label={tr("Inicio")}><Logo size={24} /></button>
      <nav>{NAV.map(([s, l]) => <button key={s} className="tap" aria-current={base === s || (s === "listas" && base === "lista") ? "page" : undefined} onClick={() => tab(s)}>{l}</button>)}</nav>
      <div className="d-nav-right">
        <button className="tap d-search" onClick={() => tab("buscar")}><span style={{ width: 16, height: 16, display: "grid" }}>{I.search}</span>{tr("Series, pelis…")}</button>
        <button className="tap d-bell" onClick={() => go("avisos")} aria-label={unread ? tr("Avisos, {0} sin leer", unread) : tr("Avisos")}>
          <span style={{ width: 22, height: 22, display: "grid" }}>{I.bell}</span>{unread > 0 && <span className="d-badge">{unread > 9 ? "9+" : unread}</span>}
        </button>
        <button className="tap" onClick={() => tab("ajustes")} aria-label={tr("Tú")} title={tr("Tú")} style={{ borderRadius: "50%", outline: base === "ajustes" ? "2px solid var(--fire)" : "none", outlineOffset: 2 }}>
          <Avatar name={name} hue={[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360} src={avatar} size={36} />
        </button>
      </div>
    </header>
  );
}

// ─── La app ─────────────────────────────────────────────────────────────────
const PAGES: Screen[] = ["inicio", "buscar", "quevemos", "radar", "listas", "lista", "calendario", "ajustes"];
const OVER: Screen[] = ["detalle", "avisos"];

export function DesktopApp() {
  const { screen, authReady, onboarded, isCloud, user, back } = useHype();
  const baseRef = useRef<Screen>("inicio");
  if (PAGES.includes(screen)) baseRef.current = screen;
  const base = baseRef.current;
  // Al cambiar de página: arriba; al volver atrás (o cerrar una ventanita): donde estabas
  useEffect(() => { if (PAGES.includes(screen)) restoreScroll(); else pendingScroll.v = null; }, [screen]);

  if (!authReady) return <div className="d-splash"><Logo size={56} /></div>;
  const needsAuth = (AUTH.includes(screen) && !(screen === "plataformas" && onboarded)) || (isCloud && !user) || !onboarded;
  if (needsAuth) {
    const name = AUTH.includes(screen) ? screen : "bienvenida";
    // En el ordenador no hace falta la bienvenida: directamente entrar o crear cuenta
    const Auth = SCREENS[name];
    return <AuthShell>{isCloud && (name === "bienvenida" || name === "cuenta") ? <Cuenta desk /> : <Auth />}<Banner framed={false} /></AuthShell>;
  }
  // Pantallas pequeñas (editar perfil, ¿te compensa?, esta noche…): en una ventana encima de la página
  const Small = !PAGES.includes(screen) && !OVER.includes(screen) ? SCREENS[screen] : null;
  return (
    <div className="d-root">
      <Intro />
      <TopNav base={base} />
      {base === "inicio" ? <DeskInicio /> : base === "quevemos" ? <DeskQueVemos /> : base === "buscar" ? <DeskBuscar /> : base === "radar" ? <DeskRadar />
        : base === "listas" ? <DeskListas /> : base === "lista" ? <DeskLista /> : base === "calendario" ? <DeskEstrenos /> : <DeskTu />}
      {screen === "detalle" && <DeskFicha />}
      {screen === "avisos" && <InboxPop onClose={back} />}
      {Small && <Modal onClose={back} width={screen === "noche" || screen === "noche-crear" ? 520 : 600}><main key={screen} style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}><Small /></main></Modal>}
      <div className="d-toasts"><Banner framed={false} /></div>
      <NamePrompt />
    </div>
  );
}
