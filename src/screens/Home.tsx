import { useEffect, useRef, useState } from "react";
import { discover, search, trending } from "../api";
import { keyOf, useHype } from "../store";
import type { Media, Provider, RadarItem } from "../types";
import { shuffle } from "../util";
import { DemoNote, Header, I, Logo, MediaCard, Poster, Section, SkelRow } from "../components/ui";

/** Estado de un título del radar según dónde está y qué plataformas tienes */
export function radarStatus(item: RadarItem, stream: Provider[] | undefined, mine: number[]) {
  if (!stream) return item.seen.length ? { text: "Disponible", ok: true } : { text: "Comprobando…", ok: false };
  const own = stream.find(p => mine.includes(p.id));
  if (own) return { text: `Ya en ${own.name}`, ok: true };
  if (stream.length) return { text: `En ${stream[0].name}`, ok: false };
  return { text: "Aún no está", ok: false };
}

export function Inicio() {
  const { go, radar, avail, myPlatforms, checkRadar, open, showcase } = useHype();
  const [trend, setTrend] = useState<Media[] | null>(null);
  const [mine, setMine] = useState<Media[] | null>(null);
  const [movies, setMovies] = useState<Media[] | null>(null);
  const [shows, setShows] = useState<Media[] | null>(null);

  useEffect(() => {
    trending("all").then(setTrend).catch(() => setTrend([]));
    if (showcase) {
      trending("movie").then(setMovies).catch(() => setMovies([]));
      trending("tv").then(setShows).catch(() => setShows([]));
    }
    if (myPlatforms.length) {
      Promise.all([discover({ type: "tv", providers: myPlatforms }), discover({ type: "movie", providers: myPlatforms })])
        .then(([a, b]) => setMine(shuffle([...a.slice(0, 10), ...b.slice(0, 10)])))
        .catch(() => setMine([]));
    }
    const t = setTimeout(checkRadar, 1200);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="screen">
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 20px 14px", flexShrink: 0 }}>
        <Logo size={26} />
        {!showcase && <button className="tap icon-btn" onClick={() => go("buscar")} aria-label="Buscar">{I.search}</button>}
      </header>
      <DemoNote />
      <div className="scroll" style={{ paddingBottom: 10 }}>
        {radar.length > 0 && (
          <Section title="Tu radar" action={showcase ? undefined : <button className="tap muted" onClick={() => go("radar")} style={{ font: "700 12px var(--sans)" }}>Ver todo</button>}>
            <div className="hrow">
              {radar.slice(0, 12).map(r => (
                <div key={keyOf(r)} style={{ width: 118, flexShrink: 0 }}>
                  <Poster m={r} width={118} tag={radarStatus(r, avail[keyOf(r)], myPlatforms)} onClick={() => open({ id: r.id, type: r.type, title: r.title, year: r.year, poster: r.poster })} />
                </div>
              ))}
            </div>
          </Section>
        )}

        {myPlatforms.length > 0 && (
          <Section title="En tus plataformas">
            {mine ? <div className="hrow">{mine.map(m => <MediaCard key={keyOf(m)} m={m} width={118} />)}</div> : <SkelRow />}
          </Section>
        )}

        <Section title="Lo que más hype da esta semana">
          {trend ? <div className="hrow">{trend.slice(0, 20).map(m => <MediaCard key={keyOf(m)} m={m} width={radar.length ? 118 : 150} />)}</div> : <SkelRow width={150} />}
        </Section>

        {showcase && (
          <>
            <Section title="Pelis del momento">
              {movies ? <div className="hrow">{movies.slice(0, 20).map(m => <MediaCard key={keyOf(m)} m={m} width={118} />)}</div> : <SkelRow />}
            </Section>
            <Section title="Series del momento">
              {shows ? <div className="hrow">{shows.slice(0, 20).map(m => <MediaCard key={keyOf(m)} m={m} width={118} />)}</div> : <SkelRow />}
            </Section>
          </>
        )}

        {!showcase && radar.length === 0 && (
          <div className="pad">
            <div style={{ padding: 18, borderRadius: 20, background: "linear-gradient(140deg, rgba(255,90,31,.25), rgba(255,90,31,.05))", border: "1px solid rgba(255,90,31,.35)" }}>
              <div className="h2" style={{ fontSize: 18 }}>Tu radar está vacío</div>
              <p className="muted" style={{ margin: "8px 0 14px", fontSize: 14 }}>Busca esa serie que estás esperando y pulsa «Me da HYPE». Te avisamos cuando llegue.</p>
              <button className="tap btn primary" onClick={() => go("buscar")}>Buscar una serie o peli</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function Buscar() {
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Media[] | null>(null);
  const [trend, setTrend] = useState<Media[] | null>(null);
  const seq = useRef(0);

  useEffect(() => { trending("all").then(setTrend).catch(() => setTrend([])); }, []);

  useEffect(() => {
    const query = q.trim();
    if (!query) { setRes(null); return; }
    const n = ++seq.current;
    const t = setTimeout(() => {
      search(query).then(r => { if (n === seq.current) setRes(r); }).catch(() => setRes([]));
    }, 320);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div className="screen">
      <Header title="Buscar" />
      <form className="pad" role="search" onSubmit={e => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); }} style={{ flexShrink: 0, marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "13px 14px", borderRadius: 16, background: "var(--card)", border: "1px solid var(--line)" }}>
          <span style={{ width: 18, height: 18, display: "grid", color: "var(--low)" }}>{I.search}</span>
          <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Series, pelis…" aria-label="Buscar series y pelis" enterKeyHint="search"
            style={{ flex: 1, minWidth: 0, background: "transparent", border: 0, outline: "none", fontSize: 16, color: "var(--ink)" }} />
          {q && <button type="button" className="tap" onClick={() => setQ("")} aria-label="Borrar" style={{ width: 18, height: 18, display: "grid", color: "var(--low)" }}>{I.close}</button>}
        </div>
      </form>
      <DemoNote />
      <div className="scroll" style={{ paddingBottom: 16 }} aria-live="polite">
        {q.trim() ? (
          res === null ? (
            <div className="grid">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skel" style={{ aspectRatio: "2 / 3" }} />)}</div>
          ) : res.length ? (
            <>
              <div className="label pad" style={{ marginBottom: 10 }}>{res.length} resultado{res.length === 1 ? "" : "s"}</div>
              <div className="grid">{res.map(m => <MediaCard key={keyOf(m)} m={m} />)}</div>
            </>
          ) : (
            <div className="pad muted" style={{ textAlign: "center", padding: "40px 30px" }}>No encontramos «{q}». Prueba con otro título o revisa cómo se escribe.</div>
          )
        ) : (
          <>
            <div className="label pad" style={{ marginBottom: 10 }}>Tendencias</div>
            {trend ? <div className="grid">{trend.slice(0, 18).map(m => <MediaCard key={keyOf(m)} m={m} />)}</div>
              : <div className="grid">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skel" style={{ aspectRatio: "2 / 3" }} />)}</div>}
          </>
        )}
      </div>
    </div>
  );
}
