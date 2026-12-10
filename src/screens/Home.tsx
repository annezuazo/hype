import { CATEGORIES, catGenres, type Category } from "../genres";
import { TopHype } from "./Social";
import { useEffect, useRef, useState } from "react";
import { discover, search, trending } from "../api";
import { keyOf, useHype } from "../store";
import type { Media, MediaType, Provider, RadarItem } from "../types";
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

        <TopHype />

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

// Se recuerda al volver de una ficha
let lastQ = "";
let lastCat: { key: string; type: MediaType } | null = null;

function Explorar({ c, type, setType, onClose }: { c: Category; type: MediaType; setType: (t: MediaType) => void; onClose: () => void }) {
  const [items, setItems] = useState<Media[] | null>(null);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(true);
  const [busy, setBusy] = useState(false);
  const genres = catGenres(c, type);

  useEffect(() => {
    setItems(null); setPage(1); setMore(true);
    if (!genres) return;
    discover({ type, genres, page: 1 }).then(r => { setItems(r); setMore(r.length >= 18); }).catch(() => setItems([]));
  }, [c.key, type]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadMore = async () => {
    if (!genres || busy) return;
    setBusy(true);
    try {
      const r = await discover({ type, genres, page: page + 1 });
      setItems(p => { const seen = new Set((p ?? []).map(keyOf)); return [...(p ?? []), ...r.filter(m => !seen.has(keyOf(m)))]; });
      setPage(page + 1); setMore(r.length >= 18);
    } catch { setMore(false); }
    setBusy(false);
  };

  return (
    <>
      <div className="pad" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 12 }}>
        <button className="tap chip on" onClick={onClose} aria-label={`Quitar categoría ${c.es}`} style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {c.es}<span style={{ width: 12, height: 12, display: "grid" }}>{I.close}</span>
        </button>
        <div style={{ display: "flex", gap: 6 }}>
          {(["tv", "movie"] as MediaType[]).map(t => (
            <button key={t} className={`tap chip${type === t ? " on" : ""}`} aria-pressed={type === t} disabled={!catGenres(c, t)} onClick={() => setType(t)}
              style={{ opacity: catGenres(c, t) ? 1 : 0.35 }}>{t === "tv" ? "Series" : "Pelis"}</button>
          ))}
        </div>
      </div>
      {!genres ? (
        <div className="pad muted" style={{ textAlign: "center", padding: "30px" }}>Esta categoría no existe en {type === "tv" ? "series" : "pelis"}.</div>
      ) : items === null ? (
        <div className="grid">{Array.from({ length: 9 }).map((_, i) => <div key={i} className="skel" style={{ aspectRatio: "2 / 3" }} />)}</div>
      ) : items.length ? (
        <>
          <div className="grid">{items.map(m => <MediaCard key={keyOf(m)} m={m} />)}</div>
          {more && <div className="pad" style={{ marginTop: 16 }}><button className="tap btn ghost" onClick={loadMore} disabled={busy}>{busy ? "Cargando…" : "Ver más"}</button></div>}
        </>
      ) : (
        <div className="pad muted" style={{ textAlign: "center", padding: "30px" }}>No hay nada en esta categoría todavía.</div>
      )}
    </>
  );
}

export function Buscar() {
  const [q, setQ0] = useState(lastQ);
  const setQ = (v: string) => { lastQ = v; setQ0(v); };
  const [browse, setBrowse0] = useState(lastCat);
  const setBrowse = (v: typeof lastCat) => { lastCat = v; setBrowse0(v); };
  const browseCat = CATEGORIES.find(c => c.key === browse?.key);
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
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Series, pelis…" aria-label="Buscar series y pelis" enterKeyHint="search"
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
          browse && browseCat ? (
            <Explorar c={browseCat} type={browse.type} setType={t => setBrowse({ key: browseCat.key, type: t })} onClose={() => setBrowse(null)} />
          ) : <>
            <div className="label pad" style={{ marginBottom: 10 }}>Categorías</div>
            <div className="hrow chips-row" style={{ gap: 8, marginBottom: 20 }}>
              {CATEGORIES.map(c => (
                <button key={c.key} className="tap chip" onClick={() => setBrowse({ key: c.key, type: c.tv ? "tv" : "movie" })} style={{ flexShrink: 0, whiteSpace: "nowrap" }}>{c.es}</button>
              ))}
            </div>
            <div className="label pad" style={{ marginBottom: 10 }}>Tendencias</div>
            {trend ? <div className="grid">{trend.slice(0, 18).map(m => <MediaCard key={keyOf(m)} m={m} />)}</div>
              : <div className="grid">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skel" style={{ aspectRatio: "2 / 3" }} />)}</div>}
          </>
        )}
      </div>
    </div>
  );
}
