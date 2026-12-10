import { CATEGORIES, catFor } from "../genres";
import { NO_FILTERS, RATINGS, RUNTIMES, YEARS, countFilters, runSearch, type Filters } from "../lib/filters";
import { Sheet } from "../components/People";
import { BecauseRows, HypePeopleRow, PeopleRow } from "./Descubrir";
import { TopHype } from "./Social";
import { useEffect, useRef, useState } from "react";
import { discover, trending } from "../api";
import { keyOf, useHype } from "../store";
import type { Media, Provider, RadarItem } from "../types";
import { shuffle } from "../util";
import { agendaInbox, myAgenda, today } from "../lib/agenda";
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
  const { go, radar, avail, myPlatforms, checkRadar, open, showcase, inbox, addInbox, progress, watched } = useHype();
  const unread = inbox.filter(x => !x.read).length;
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
    // Una vez al día: capítulos nuevos y estrenos de mañana → al buzón
    if (!showcase) {
      let last = "";
      try { last = localStorage.getItem("hype:agenda-dia") ?? ""; } catch { /* nada */ }
      if (last !== today()) {
        setTimeout(() => myAgenda(radar, progress, watched).then(items => {
          addInbox(agendaInbox(items, progress));
          try { localStorage.setItem("hype:agenda-dia", today()); } catch { /* nada */ }
        }).catch(() => {}), 2500);
      }
    }
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="screen">
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 20px 14px", flexShrink: 0 }}>
        <Logo size={26} />
        {!showcase && (
          <div style={{ display: "flex", gap: 8 }}>
            <button className="tap icon-btn" onClick={() => go("avisos")} aria-label={unread ? `Avisos, ${unread} sin leer` : "Avisos"} style={{ position: "relative" }}>
              {I.bell}
              {unread > 0 && <span aria-hidden style={{ position: "absolute", top: 4, right: 4, minWidth: 16, height: 16, padding: "0 4px", boxSizing: "border-box", borderRadius: 8, background: "var(--fire)", color: "#fff", font: "800 10px/16px var(--sans)", textAlign: "center" }}>{unread > 9 ? "9+" : unread}</span>}
            </button>
          </div>
        )}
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

        <BecauseRows />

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
let lastF: Filters = NO_FILTERS;

export function FiltersPanel({ f, setF, close, results }: { f: Filters; setF: (f: Filters) => void; close: () => void; results?: number | null }) {
  const { onlyMine, setOnlyMine, myPlatforms } = useHype();
  const cats = f.type === "all" ? CATEGORIES : catFor(f.type);
  const chip = (on: boolean, label: string, onClick: () => void) => <button key={label} className={`tap chip${on ? " on" : ""}`} aria-pressed={on} onClick={onClick} style={{ flexShrink: 0, whiteSpace: "nowrap" }}>{label}</button>;
  const Title = ({ children }: { children: string }) => <h3 className="label" style={{ margin: "20px 0 10px" }}>{children}</h3>;
  return (
    <>
      {myPlatforms.length > 0 && (
        <button type="button" className="tap" role="switch" aria-checked={onlyMine} onClick={() => setOnlyMine(!onlyMine)}
          style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", minHeight: 52, padding: "0 14px", borderRadius: 16, background: "var(--card)", border: "1px solid var(--line)", font: "800 14px var(--sans)", color: "var(--ink)" }}>
          Solo en mis plataformas
          <span style={{ width: 42, height: 24, borderRadius: 12, padding: 3, boxSizing: "border-box", background: onlyMine ? "var(--flame-deep)" : "var(--raised)", transition: "background .2s" }}>
            <span style={{ display: "block", width: 18, height: 18, borderRadius: 9, background: "#fff", transform: `translateX(${onlyMine ? 18 : 0}px)`, transition: "transform .2s" }} />
          </span>
        </button>
      )}
      <Title>Qué buscas</Title>
      <div style={{ display: "flex", gap: 8 }}>{([["all", "Todo"], ["tv", "Series"], ["movie", "Pelis"]] as const).map(([k, l]) => chip(f.type === k, l, () => setF({ ...f, type: k, maxRuntime: k === "tv" ? 0 : f.maxRuntime })))}</div>
      <Title>Categorías</Title>
      <div className="hrow chips-row" style={{ gap: 8, margin: "0 -20px" }}>{cats.map(c => chip(f.cats.includes(c.key), c.es, () => setF({ ...f, cats: f.cats.includes(c.key) ? f.cats.filter(x => x !== c.key) : [...f.cats, c.key] })))}</div>
      <Title>Año</Title>
      <div className="hrow chips-row" style={{ gap: 8, margin: "0 -20px" }}>{chip(!f.years, "Cualquiera", () => setF({ ...f, years: null }))}{YEARS.map(y => chip(f.years === y.key, y.label, () => setF({ ...f, years: y.key })))}</div>
      <Title>Nota mínima</Title>
      <div style={{ display: "flex", gap: 8 }}>{RATINGS.map(r => chip(f.minRating === r.v, r.v ? `★ ${r.label}` : r.label, () => setF({ ...f, minRating: r.v })))}</div>
      {f.type !== "tv" && <>
        <Title>Duración (pelis)</Title>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{RUNTIMES.map(r => chip(f.maxRuntime === r.v, r.label, () => setF({ ...f, maxRuntime: r.v })))}</div>
      </>}
      <div style={{ display: "flex", gap: 10, marginTop: 24 }}>
        <button className="tap btn ghost" onClick={() => setF(NO_FILTERS)} style={{ flex: 1 }}>Quitar filtros</button>
        <button className="tap btn primary" onClick={close} style={{ flex: 1.4 }}>{results == null ? "Ver resultados" : `Ver ${results} resultado${results === 1 ? "" : "s"}`}</button>
      </div>
    </>
  );
}

export function Buscar() {
  const { onlyMine, myPlatforms } = useHype();
  const [q, setQ0] = useState(lastQ);
  const setQ = (v: string) => { lastQ = v; setQ0(v); };
  const [f, setF0] = useState<Filters>(lastF);
  const setF = (v: Filters) => { lastF = v; setF0(v); };
  const [open, setOpen] = useState(false);
  const [res, setRes] = useState<Media[] | null>(null);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  const mine = onlyMine && myPlatforms.length ? myPlatforms : null;
  const n = countFilters(f) + Number(!!mine);

  useEffect(() => {
    const k = ++seq.current;
    setRes(null); setPage(1);
    const t = setTimeout(() => runSearch(q, f, mine).then(r => { if (k === seq.current) setRes(r); }).catch(() => setRes([])), q ? 320 : 0);
    return () => clearTimeout(t);
  }, [q, f, mine?.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const more = async () => {
    setBusy(true);
    const r = await runSearch(q, f, mine, page + 1).catch(() => [] as Media[]);
    setRes(p => { const seen = new Set((p ?? []).map(keyOf)); return [...(p ?? []), ...r.filter(m => !seen.has(keyOf(m)))]; });
    setPage(page + 1); setBusy(false);
  };
  const canMore = !q.trim() && (countFilters(f) > 0 || !!mine) && (res?.length ?? 0) >= 16;

  return (
    <div className="screen">
      <Header title="Buscar" />
      <form className="pad" role="search" onSubmit={e => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); }} style={{ flexShrink: 0, marginBottom: 12, display: "flex", gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 10, padding: "13px 14px", borderRadius: 16, background: "var(--card)", border: "1px solid var(--line)" }}>
          <span style={{ width: 18, height: 18, display: "grid", color: "var(--low)" }}>{I.search}</span>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Series, pelis, actores…" aria-label="Buscar series, pelis y gente" enterKeyHint="search"
            style={{ flex: 1, minWidth: 0, background: "transparent", border: 0, outline: "none", fontSize: 16, color: "var(--ink)" }} />
          {q && <button type="button" className="tap" onClick={() => setQ("")} aria-label="Borrar" style={{ width: 18, height: 18, display: "grid", color: "var(--low)" }}>{I.close}</button>}
        </div>
        <button type="button" className="tap" onClick={() => setOpen(true)} aria-label={n ? `Filtros, ${n} puestos` : "Filtros"}
          style={{ position: "relative", flexShrink: 0, display: "flex", alignItems: "center", gap: 8, padding: "0 14px", borderRadius: 16, background: n ? "var(--ink)" : "var(--card)", color: n ? "var(--bg)" : "var(--ink)", border: "1px solid var(--line)", font: "800 13.5px var(--sans)" }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
          Filtros{n > 0 && <span style={{ minWidth: 18, height: 18, borderRadius: 9, background: "var(--fire)", color: "#fff", font: "800 11px/18px var(--sans)", textAlign: "center", padding: "0 4px", boxSizing: "border-box" }}>{n}</span>}
        </button>
      </form>
      <DemoNote />
      <div className="scroll" style={{ paddingBottom: 16 }} aria-live="polite">
        {q.trim() && <HypePeopleRow query={q} />}
        {q.trim() && <PeopleRow query={q} />}
        <div className="label pad" style={{ marginBottom: 10 }}>
          {q.trim() ? (res ? `${res.length} resultado${res.length === 1 ? "" : "s"}${mine ? " en tus plataformas" : ""}` : "Buscando…") : n ? "Con tus filtros" : "Tendencias"}
        </div>
        {res === null ? (
          <div className="grid">{Array.from({ length: 9 }).map((_, i) => <div key={i} className="skel" style={{ aspectRatio: "2 / 3" }} />)}</div>
        ) : res.length ? (
          <>
            <div className="grid">{res.map(m => <MediaCard key={keyOf(m)} m={m} />)}</div>
            {canMore && <div className="pad" style={{ marginTop: 16 }}><button className="tap btn ghost" onClick={more} disabled={busy}>{busy ? "Cargando…" : "Ver más"}</button></div>}
          </>
        ) : (
          <div className="pad muted" style={{ textAlign: "center", padding: "40px 30px", lineHeight: 1.5 }}>
            {q.trim() ? <>No hay series ni pelis con «{q}»{n ? " con estos filtros" : ""}.</> : "No hay nada con estos filtros."}
            {n > 0 && <><br /><button className="tap" onClick={() => setOpen(true)} style={{ marginTop: 12, minHeight: 40, font: "800 14px var(--sans)", color: "var(--fire-2)" }}>Cambiar filtros</button></>}
          </div>
        )}
      </div>
      {open && <Sheet title="Filtros" onClose={() => setOpen(false)}><FiltersPanel f={f} setF={setF} close={() => setOpen(false)} results={res?.length ?? null} /></Sheet>}
    </div>
  );
}
