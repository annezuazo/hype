import { tr } from "../i18n";
import { FilterList, filterSections, type FilterSection } from "../components/Filters";
import { NO_FILTERS, countFilters, runSearch, type Filters } from "../lib/filters";
import { Sheet } from "../components/People";
import { BecauseRows, HypePeopleRow, PeopleRow } from "./Descubrir";
import { TopHype } from "./Social";
import { useEffect, useRef, useState } from "react";
import { discover, logoFor, trending } from "../api";
import { keyOf, useHype } from "../store";
import type { Media, Provider, RadarItem } from "../types";
import { shuffle } from "../util";
import { agendaInbox, myAgenda, today } from "../lib/agenda";
import { DemoNote, Header, I, Logo, MediaCard, Poster, ProviderBadge, Section, SkelRow } from "../components/ui";

/** Estado de un título del radar según dónde está y qué plataformas tienes */
export function radarStatus(item: RadarItem, stream: Provider[] | undefined, mine: number[]) {
  if (!stream) return item.seen.length ? { text: tr("Disponible"), ok: true } : { text: tr("Comprobando…"), ok: false };
  const own = stream.find(p => mine.includes(p.id));
  if (own) return { text: `Ya en ${own.name}`, ok: true };
  if (stream.length) return { text: `En ${stream[0].name}`, ok: false };
  return { text: tr("Aún no está"), ok: false };
}

export function Inicio() {
  const { go, radar, avail, myPlatforms, checkRadar, open, showcase, inbox, requests, addInbox, progress, watched } = useHype();
  const unread = inbox.filter(x => !x.read).length + requests.length;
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
            <button className="tap icon-btn" onClick={() => go("avisos")} aria-label={unread ? tr("Avisos, {0} sin leer", unread) : tr("Avisos")} style={{ position: "relative" }}>
              {I.bell}
              {unread > 0 && <span aria-hidden style={{ position: "absolute", top: 4, right: 4, minWidth: 16, height: 16, padding: "0 4px", boxSizing: "border-box", borderRadius: 8, background: "var(--fire)", color: "#fff", font: "800 10px/16px var(--sans)", textAlign: "center" }}>{unread > 9 ? "9+" : unread}</span>}
            </button>
          </div>
        )}
      </header>
      <DemoNote />
      <div className="scroll" style={{ paddingBottom: 10 }}>
        {radar.length > 0 && (
          <Section title={tr("Tu radar")} action={showcase ? undefined : <button className="tap muted" onClick={() => go("radar")} style={{ font: "700 12px var(--sans)" }}>{tr("Ver todo")}</button>}>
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
          <Section title={tr("En tus plataformas")}>
            {mine ? <div className="hrow">{mine.map(m => <MediaCard key={keyOf(m)} m={m} width={118} />)}</div> : <SkelRow />}
          </Section>
        )}

        <BecauseRows />

        <TopHype />

        <Section title={tr("Lo que más hype da esta semana")}>
          {trend ? <div className="hrow">{trend.slice(0, 20).map(m => <MediaCard key={keyOf(m)} m={m} width={radar.length ? 118 : 150} />)}</div> : <SkelRow width={150} />}
        </Section>

        {showcase && (
          <>
            <Section title={tr("Pelis del momento")}>
              {movies ? <div className="hrow">{movies.slice(0, 20).map(m => <MediaCard key={keyOf(m)} m={m} width={118} />)}</div> : <SkelRow />}
            </Section>
            <Section title={tr("Series del momento")}>
              {shows ? <div className="hrow">{shows.slice(0, 20).map(m => <MediaCard key={keyOf(m)} m={m} width={118} />)}</div> : <SkelRow />}
            </Section>
          </>
        )}

        {!showcase && radar.length === 0 && (
          <div className="pad">
            <div style={{ padding: 18, borderRadius: 20, background: "linear-gradient(140deg, rgba(255,90,31,.25), rgba(255,90,31,.05))", border: "1px solid rgba(255,90,31,.35)" }}>
              <div className="h2" style={{ fontSize: 18 }}>{tr("Tu radar está vacío")}</div>
              <p className="muted" style={{ margin: "8px 0 14px", fontSize: 14 }}>{tr("Busca esa serie que estás esperando y pulsa «Me da HYPE». Te avisamos cuando llegue.")}</p>
              <button className="tap btn primary" onClick={() => go("buscar")}>{tr("Buscar una serie o peli")}</button>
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
  const { onlyMine, setOnlyMine, myPlatforms, platformNames } = useHype();
  const where: FilterSection = {
    key: "donde", title: tr("Dónde verlo"), active: onlyMine && myPlatforms.length > 0,
    value: onlyMine && myPlatforms.length ? myPlatforms.map(id => (platformNames[id] ?? "").replace(/ Video$|\+$/, "")).filter(Boolean).slice(0, 2).join(", ") + (myPlatforms.length > 2 ? "…" : "") : tr("Donde sea"),
    body: myPlatforms.length ? (
      <div role="radiogroup" aria-label={tr("Dónde verlo")} style={{ paddingBottom: 8 }}>
        {([[false, tr("Donde sea")], [true, tr("Solo en mis plataformas")]] as const).map(([v, l]) => (
          <button key={l} className="tap" role="radio" aria-checked={onlyMine === v} onClick={() => setOnlyMine(v)}
            style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", minHeight: 46, color: "var(--ink)", font: `${onlyMine === v ? 800 : 600} 14.5px var(--sans)`, textAlign: "left" }}>
            {l}<span aria-hidden style={{ width: 22, height: 22, borderRadius: "50%", display: "grid", placeItems: "center", border: onlyMine === v ? 0 : "2px solid rgba(255,243,236,.22)", background: onlyMine === v ? "var(--flash)" : "transparent", color: "var(--on-flash)", font: "900 12px var(--sans)" }}>{onlyMine === v ? "✓" : ""}</span>
          </button>
        ))}
        <div style={{ display: "flex", gap: 6, padding: "4px 0 6px" }}>{myPlatforms.map(id => <ProviderBadge key={id} p={{ id, name: platformNames[id] ?? "", logo: logoFor(id) }} size={28} />)}</div>
      </div>
    ) : <p className="muted" style={{ fontSize: 13, margin: "0 0 12px" }}>{tr("Marca tus plataformas en «Tú» para poder filtrar por ellas.")}</p>,
  };
  const secs = filterSections(f, setF);
  return (
    <>
      <FilterList sections={[secs[0], where, ...secs.slice(1)]} />
      <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
        <button className="tap btn ghost" onClick={() => { setF(NO_FILTERS); setOnlyMine(false); }} style={{ flex: 1 }}>{tr("Borrar todo")}</button>
        <button className="tap btn primary" onClick={close} style={{ flex: 1.4 }}>{results == null ? tr("Ver resultados") : tr("Ver {0} resultado{1}", results, results === 1 ? "" : "s")}</button>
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
      <Header title={tr("Buscar")} />
      <form className="pad" role="search" onSubmit={e => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); }} style={{ flexShrink: 0, marginBottom: 12, display: "flex", gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 10, padding: "13px 14px", borderRadius: 16, background: "var(--card)", border: "1px solid var(--line)" }}>
          <span style={{ width: 18, height: 18, display: "grid", color: "var(--low)" }}>{I.search}</span>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder={tr("Series, pelis, actores…")} aria-label={tr("Buscar series, pelis y gente")} enterKeyHint="search"
            style={{ flex: 1, minWidth: 0, background: "transparent", border: 0, outline: "none", fontSize: 16, color: "var(--ink)" }} />
          {q && <button type="button" className="tap" onClick={() => setQ("")} aria-label={tr("Borrar")} style={{ width: 18, height: 18, display: "grid", color: "var(--low)" }}>{I.close}</button>}
        </div>
        <button type="button" className="tap" onClick={() => setOpen(true)} aria-label={n ? tr("Filtros, {0} puestos", n) : tr("Filtros")}
          style={{ position: "relative", flexShrink: 0, display: "flex", alignItems: "center", gap: 8, padding: "0 14px", borderRadius: 16, background: n ? "var(--ink)" : "var(--card)", color: n ? "var(--bg)" : "var(--ink)", border: "1px solid var(--line)", font: "800 13.5px var(--sans)" }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
          {tr("Filtros")}{n > 0 && <span style={{ minWidth: 18, height: 18, borderRadius: 9, background: "var(--fire)", color: "#fff", font: "800 11px/18px var(--sans)", textAlign: "center", padding: "0 4px", boxSizing: "border-box" }}>{n}</span>}
        </button>
      </form>
      <DemoNote />
      <div className="scroll" style={{ paddingBottom: 16 }} aria-live="polite">
        {q.trim() && <HypePeopleRow query={q} />}
        {q.trim() && <PeopleRow query={q} />}
        <div className="label pad" style={{ marginBottom: 10 }}>
          {q.trim() ? (res ? `${res.length === 1 ? tr("1 resultado") : tr("{0} resultados", res.length)}${mine ? tr(" en tus plataformas") : ""}` : tr("Buscando…")) : n ? tr("Con tus filtros") : tr("Tendencias")}
        </div>
        {res === null ? (
          <div className="grid">{Array.from({ length: 9 }).map((_, i) => <div key={i} className="skel" style={{ aspectRatio: "2 / 3" }} />)}</div>
        ) : res.length ? (
          <>
            <div className="grid">{res.map(m => <MediaCard key={keyOf(m)} m={m} />)}</div>
            {canMore && <div className="pad" style={{ marginTop: 16 }}><button className="tap btn ghost" onClick={more} disabled={busy}>{busy ? tr("Cargando…") : tr("Ver más")}</button></div>}
          </>
        ) : (
          <div className="pad muted" style={{ textAlign: "center", padding: "40px 30px", lineHeight: 1.5 }}>
            {q.trim() ? <>{tr("No hay series ni pelis con «")}{q}»{n ? tr(" con estos filtros") : ""}.</> : tr("No hay nada con estos filtros.")}
            {n > 0 && <><br /><button className="tap" onClick={() => setOpen(true)} style={{ marginTop: 12, minHeight: 40, font: "800 14px var(--sans)", color: "var(--fire-2)" }}>{tr("Cambiar filtros")}</button></>}
          </div>
        )}
      </div>
      {open && <Sheet title={tr("Filtros")} onClose={() => setOpen(false)}><FiltersPanel f={f} setF={setF} close={() => setOpen(false)} results={res?.length ?? null} /></Sheet>}
    </div>
  );
}
