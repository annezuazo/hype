import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IMG, providerLink, upcomingMonth } from "../api";
import { useHype } from "../store";
import type { InboxItem } from "../types";
import { Header, I, Poster, ProviderBadge } from "../components/ui";
import { Avatar, GENRE_NAME } from "./Social";
import { addDays, dayLabel, myAgenda, today, type AgendaItem } from "../lib/agenda";

const TAGS: Record<AgendaItem["kind"], string> = { capitulo: "Nuevo capítulo", temporada: "Nueva temporada", serie: "Serie nueva", peli: "Peli" };

// ─── Calendario de estrenos ─────────────────────────────────────────────────

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
export const monthKey = (iso: string) => iso.slice(0, 7);
export const nextMonth = (mk: string, n = 1) => { const [y, m] = mk.split("-").map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); return d.toISOString().slice(0, 7); };
export const monthName = (mk: string, withYear = true) => { const d = new Date(mk + "-15T12:00:00"); return cap(d.toLocaleDateString("es-ES", withYear ? { month: "long", year: "numeric" } : { month: "long" })).replace(" de ", " "); };
/** «Hoy · jueves 11», «Viernes 12», «Martes 6 de enero · 2027» */
export const fullDay = (iso: string) => {
  const t = today(), d = new Date(iso + "T12:00:00");
  const wd = d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric" });
  if (iso === t) return `Hoy · ${wd}`;
  if (iso === addDays(t, 1)) return `Mañana · ${wd}`;
  if (iso === addDays(t, -1)) return `Ayer · ${wd}`;
  let out = cap(wd);
  if (monthKey(iso) !== monthKey(t)) out += ` de ${d.toLocaleDateString("es-ES", { month: "long" })}`;
  if (iso.slice(0, 4) !== t.slice(0, 4)) out += ` · ${iso.slice(0, 4)}`;
  return out;
};
const toItem = (m: { id: number; type: "movie" | "tv"; title: string; poster?: string | null; date: string; genreIds?: number[] }): AgendaItem & { genre?: string } => ({
  date: m.date, media: { id: m.id, type: m.type, title: m.title, poster: m.poster }, kind: m.type === "movie" ? "peli" : "serie", label: m.type === "movie" ? "Peli" : "Serie nueva",
  genre: (m.genreIds ?? []).map(g => GENRE_NAME.get(g)).find(Boolean),
});
type AllFilter = "all" | "tv" | "movie" | "mine";
const monthCache = new Map<string, (AgendaItem & { genre?: string })[]>();
async function loadMonth(mk: string, f: AllFilter, myPlatforms: number[]) {
  const k = `${mk}|${f}|${f === "mine" ? myPlatforms.join(",") : ""}`;
  if (monthCache.has(k)) return monthCache.get(k)!;
  const list = await upcomingMonth(mk, { type: f === "mine" ? "all" : f, providers: f === "mine" ? myPlatforms : undefined, from: monthKey(today()) === mk ? today() : undefined });
  const items = list.map(toItem);
  monthCache.set(k, items);
  return items;
}

/** Una fila de estreno: póster, título y la campana de «Recuérdamelo» */
function AgendaRow({ i, dateTile }: { i: AgendaItem & { genre?: string }; dateTile?: boolean }) {
  const { open, hasReminder, toggleReminder, notify, inRadar, addToRadar } = useHype();
  const on = hasReminder(i.media, i.date);
  const d = new Date(i.date + "T12:00:00");
  const inR = inRadar(i.media as any);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, borderTop: "1px solid var(--line)" }}>
      {dateTile && (
        <span aria-hidden style={{ width: 40, flexShrink: 0, textAlign: "center" }}>
          <span style={{ display: "block", font: "900 18px var(--display)" }}>{d.getDate()}</span>
          <span style={{ display: "block", font: "800 10px var(--sans)", letterSpacing: ".08em", color: "var(--mid)", textTransform: "uppercase" }}>{d.toLocaleDateString("es-ES", { month: "short" }).replace(".", "")}</span>
        </span>
      )}
      <button className="tap" onClick={() => open({ ...i.media })} style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 12, padding: "8px 0", color: "var(--ink)", textAlign: "left" }}>
        <span style={{ width: 42, flexShrink: 0 }}><Poster m={i.media} width={42} /></span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", font: "800 14.5px var(--sans)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i.media.title}</span>
          <span className="muted" style={{ display: "block", fontSize: 12.5, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {dateTile ? `${i.media.type === "movie" ? "Peli" : "Serie"}${i.genre ? ` · ${i.genre}` : ""}` : `${i.label}${i.name && i.kind === "capitulo" ? ` · «${i.name}»` : ""}`}
          </span>
        </span>
        {!dateTile && <span style={{ padding: "4px 8px", borderRadius: 7, font: "800 10.5px var(--sans)", whiteSpace: "nowrap", background: i.out ? "var(--flash)" : "var(--raised)", color: i.out ? "var(--on-flash)" : "var(--mid)" }}>{i.out ? "Ya está" : TAGS[i.kind]}</span>}
      </button>
      {dateTile && !inR ? (
        <button className="tap" aria-label={`Añadir ${i.media.title} a tu radar`} title="Añadir a tu radar"
          onClick={() => { addToRadar({ id: i.media.id, type: i.media.type, title: i.media.title, poster: i.media.poster ?? null } as any, []); notify({ title: "Añadida a tu radar", text: `Te avisamos cuando «${i.media.title}» llegue.` }); }}
          style={{ width: 36, height: 36, flexShrink: 0, borderRadius: "50%", display: "grid", placeItems: "center", border: "1px solid var(--line)", color: "var(--ink)" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
        </button>
      ) : !i.out && (
        <button className="tap" aria-pressed={on} aria-label={on ? `Quitar el recordatorio de ${i.media.title}` : `Recuérdame ${i.media.title}`} title={on ? "Te lo recordaremos" : "Recuérdamelo"}
          onClick={async () => { const now = await toggleReminder({ ...i.media, date: i.date, label: i.label }); notify(now ? { title: "Te lo recordamos", text: `${dayLabel(i.date)} te llega un aviso.` } : { title: "Recordatorio quitado" }); }}
          style={{ width: 36, height: 36, flexShrink: 0, borderRadius: "50%", display: "grid", placeItems: "center", background: on ? "var(--flash)" : "transparent", color: on ? "var(--on-flash)" : "var(--low)", border: on ? 0 : "1px solid var(--line)" }}>
          <span style={{ width: 16, height: 16, display: "grid" }}>{I.bell}</span>
        </button>
      )}
    </div>
  );
}

const CalIcon = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M4 10h16M9 3v4M15 3v4" /></svg>
const ListIcon = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" fill="currentColor" /><circle cx="4.5" cy="12" r="1" fill="currentColor" /><circle cx="4.5" cy="18" r="1" fill="currentColor" /></svg>

export function Calendario() {
  const { radar, progress, watched, myPlatforms } = useHype();
  const [tabSel, setTab] = useState<"mio" | "todo">("mio");
  const [view, setView] = useState<"lista" | "mes">("lista");
  const [mine, setMine] = useState<AgendaItem[] | null>(null);
  useEffect(() => { myAgenda(radar, progress, watched).then(setMine).catch(() => setMine([])); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="screen">
      <Header back title={view === "mes" ? "Calendario" : "Estrenos"} right={
        <button className="tap icon-btn" onClick={() => setView(v => (v === "mes" ? "lista" : "mes"))} aria-label={view === "mes" ? "Ver en lista" : "Abrir el calendario del mes"}>{view === "mes" ? ListIcon : CalIcon}</button>
      } />
      <div className="pad" style={{ display: "flex", gap: 6, flexShrink: 0 }}>
        {([["mio", "Lo tuyo"], ["todo", view === "mes" ? "Todos los estrenos" : "Próximos estrenos"]] as const).map(([k, l]) => (
          <button key={k} className={`tap chip${tabSel === k ? " on" : ""}`} aria-pressed={tabSel === k} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {view === "mes" ? <MesView tab={tabSel} mine={mine} />
        : tabSel === "mio" ? <LoTuyo mine={mine} />
        : <Proximos myPlatforms={myPlatforms} />}
    </div>
  );
}

/** «Lo tuyo»: tira de días con el mes arriba y la lista por días */
function LoTuyo({ mine }: { mine: AgendaItem[] | null }) {
  const [day, setDay] = useState<string | null>(null);
  const days = useMemo(() => Array.from({ length: 35 }, (_, i) => addDays(today(), i)), []);
  const [month, setMonth] = useState(monthKey(today()));
  const strip = useRef<HTMLDivElement>(null);
  const has = new Set((mine ?? []).map(i => i.date));
  const onScroll = () => { const el = strip.current; if (!el) return; const i = Math.min(days.length - 1, Math.max(0, Math.round(el.scrollLeft / 52))); setMonth(monthKey(day && Math.abs(days.indexOf(day) - i) < 6 ? day : days[i])); };
  const shown = (mine ?? []).filter(i => !day || i.date === day);
  const groups: { date: string; items: AgendaItem[] }[] = [];
  for (const i of shown) { const g = groups[groups.length - 1]; if (g && g.date === i.date) g.items.push(i); else groups.push({ date: i.date, items: [i] }); }
  return (
    <>
      <div className="pad" style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", paddingTop: 16, flexShrink: 0 }}>
        <span style={{ font: "900 20px var(--display)", letterSpacing: "-.04em" }} aria-live="polite">{monthName(month, false)} <span style={{ color: "var(--mid)", fontWeight: 800 }}>{month.slice(0, 4)}</span></span>
        {(day || month !== monthKey(today())) ? <button className="tap" onClick={() => { setDay(null); strip.current?.scrollTo({ left: 0, behavior: "smooth" }); setMonth(monthKey(today())); }} style={{ minHeight: 32, font: "800 12.5px var(--sans)", color: "var(--fire-2)" }}>Hoy</button> : null}
      </div>
      <div ref={strip} onScroll={onScroll} className="hrow" role="group" aria-label="Elegir día" style={{ gap: 6, padding: "10px 20px 10px", flexShrink: 0 }}>
        {days.map(d => {
          const dt = new Date(d + "T12:00:00"), on = day === d, isT = d === today();
          return (
            <button key={d} className="tap" aria-pressed={on} aria-label={fullDay(d)} onClick={() => { setDay(on ? null : d); setMonth(monthKey(d)); }}
              style={{ position: "relative", width: 46, flexShrink: 0, padding: "8px 0 7px", borderRadius: 14, display: "grid", justifyItems: "center", gap: 2, background: on ? "var(--ink)" : "var(--card)", border: `${isT && !on ? 2 : 1}px solid ${isT && !on ? "var(--fire)" : on ? "transparent" : "var(--line)"}`, color: on ? "var(--bg)" : "var(--ink)" }}>
              {dt.getDate() === 1 && <span aria-hidden style={{ position: "absolute", top: -9, left: "50%", transform: "translateX(-50%)", padding: "1px 5px", borderRadius: 5, background: "var(--fire)", color: "#fff", font: "800 8.5px var(--sans)", textTransform: "uppercase", whiteSpace: "nowrap" }}>{dt.toLocaleDateString("es-ES", { month: "short" }).replace(".", "")}</span>}
              <span style={{ font: "700 10.5px var(--sans)", textTransform: "uppercase", opacity: 0.75 }}>{dt.toLocaleDateString("es-ES", { weekday: "short" }).replace(".", "")}</span>
              <span style={{ font: "800 17px var(--display)" }}>{dt.getDate()}</span>
              <span style={{ width: 5, height: 5, borderRadius: 3, background: has.has(d) ? "var(--fire)" : "transparent" }} />
            </button>
          );
        })}
      </div>
      <div className="scroll" style={{ padding: "4px 20px 24px" }}>
        {mine === null ? (
          <div style={{ display: "grid", gap: 10 }}>{[0, 1, 2, 3].map(i => <div key={i} className="skel" style={{ height: 76 }} />)}</div>
        ) : !groups.length ? (
          <div className="muted" style={{ textAlign: "center", padding: "40px 16px", fontSize: 14, lineHeight: 1.5 }}>
            {day ? `Nada para el ${dayLabel(day).toLowerCase()}.` : "Cuando tengas series en el radar o vayas siguiendo una, aquí verás cuándo salen los capítulos y los estrenos."}
          </div>
        ) : groups.map(g => (
          <section key={g.date} style={{ marginBottom: 14 }}>
            <h2 style={{ margin: "6px 0 8px", font: "800 12.5px var(--sans)", color: g.date === today() ? "var(--fire-2)" : "var(--mid)" }}>{fullDay(g.date)}</h2>
            {g.items.map(i => <AgendaRow key={`${i.media.type}-${i.media.id}-${i.label}`} i={i} />)}
          </section>
        ))}
      </div>
    </>
  );
}

/** «Próximos estrenos»: todos, mes a mes; al bajar se carga el siguiente */
function Proximos({ myPlatforms }: { myPlatforms: number[] }) {
  const [f, setF] = useState<AllFilter>("all");
  const [months, setMonths] = useState<{ mk: string; items: (AgendaItem & { genre?: string })[] }[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const loadNext = useCallback(async (reset = false) => {
    if (busy && !reset) return;
    setBusy(true); setErr(false);
    const mk = reset ? monthKey(today()) : nextMonth(months[months.length - 1]?.mk ?? monthKey(today()), months.length ? 1 : 0);
    try {
      const items = await loadMonth(mk, f, myPlatforms);
      setMonths(ms => [...(reset ? [] : ms), { mk, items }]);
    } catch { setErr(true); }
    setBusy(false);
  }, [busy, months, f, myPlatforms]);
  useEffect(() => { setMonths([]); loadNext(true); }, [f]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = end.current; if (!el || months.length >= 12) return;
    // Solo se carga solo el siguiente mes si el último tenía algo (si no, botón)
    if (!months[months.length - 1]?.items.length) return;
    const io = new IntersectionObserver(es => { if (es[0].isIntersecting && !busy && months.length) loadNext(); }, { rootMargin: "200px" });
    io.observe(el); return () => io.disconnect();
  }, [months, busy, loadNext]);
  const chip = (k: AllFilter, l: string) => <button key={k} className={`tap chip${f === k ? " on" : ""}`} aria-pressed={f === k} onClick={() => setF(k)} style={{ flexShrink: 0 }}>{l}</button>;
  return (
    <>
      <div className="hrow chips-row" style={{ gap: 6, padding: "12px 20px 4px", flexShrink: 0 }}>
        {chip("all", "Todo")}{chip("tv", "Series")}{chip("movie", "Pelis")}{myPlatforms.length > 0 && chip("mine", "Mis plataformas")}
      </div>
      <div className="scroll" style={{ padding: "0 20px 24px" }}>
        {months.map(({ mk, items }) => (
          <section key={mk}>
            <div style={{ position: "sticky", top: 0, zIndex: 2, display: "flex", alignItems: "baseline", justifyContent: "space-between", padding: "14px 0 6px", background: "var(--bg)" }}>
              <h2 style={{ margin: 0, font: "900 19px var(--display)", letterSpacing: "-.04em" }}>{monthName(mk)}</h2>
              <span className="muted" style={{ font: "700 12px var(--sans)" }}>{items.length ? `${items.length} estreno${items.length === 1 ? "" : "s"}` : ""}</span>
            </div>
            {items.length ? items.map(i => <AgendaRow key={`${i.media.type}-${i.media.id}`} i={i} dateTile />)
              : <p className="muted" style={{ fontSize: 13.5, margin: "6px 0 10px" }}>No hemos encontrado estrenos este mes{f === "mine" ? " en tus plataformas" : ""}.</p>}
          </section>
        ))}
        {err && <p className="muted" style={{ fontSize: 13.5, textAlign: "center", margin: "18px 0" }}>No se han podido cargar. <button className="tap" onClick={() => loadNext()} style={{ color: "var(--fire-2)", font: "800 13.5px var(--sans)" }}>Reintentar</button></p>}
        <div ref={end} />
        {busy ? <div style={{ display: "grid", gap: 10, marginTop: 10 }}>{[0, 1, 2].map(i => <div key={i} className="skel" style={{ height: 70 }} />)}</div>
          : months.length > 0 && months.length < 12 && <button className="tap btn ghost" onClick={() => loadNext()} style={{ marginTop: 16 }}>Ver {monthName(nextMonth(months[months.length - 1].mk), false).toLowerCase()}</button>}
      </div>
    </>
  );
}

/** El mes entero en cuadrícula; al tocar un día, abajo lo que sale */
function MesView({ tab, mine }: { tab: "mio" | "todo"; mine: AgendaItem[] | null }) {
  const [mk, setMk] = useState(monthKey(today()));
  const [all, setAll] = useState<(AgendaItem & { genre?: string })[] | null>(null);
  const [day, setDay] = useState<string | null>(today());
  useEffect(() => {
    if (tab !== "todo") return;
    setAll(null);
    let ok = true;
    upcomingMonth(mk, {}).then(l => { if (ok) setAll(l.map(toItem)); }).catch(() => ok && setAll([]));
    return () => { ok = false; };
  }, [tab, mk]);
  const items = tab === "mio" ? mine : all;
  const byDay = new Map<string, AgendaItem[]>();
  for (const i of items ?? []) { if (monthKey(i.date) !== mk) continue; byDay.set(i.date, [...(byDay.get(i.date) ?? []), i]); }
  const [y, m] = mk.split("-").map(Number);
  const firstDow = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const nDays = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(firstDow).fill(null), ...Array.from({ length: nDays }, (_, i) => `${mk}-${String(i + 1).padStart(2, "0")}`)];
  const t = today();
  const sel = day && monthKey(day) === mk ? day : null;
  const nav = (n: number) => { const nm = nextMonth(mk, n); setMk(nm); setDay(nm === monthKey(t) ? t : null); };
  const arrow = (n: number) => (
    <button className="tap" onClick={() => nav(n)} aria-label={n < 0 ? "Mes anterior" : "Mes siguiente"} style={{ width: 38, height: 38, borderRadius: "50%", border: "1px solid var(--line)", display: "grid", placeItems: "center", color: "var(--ink)" }}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={n < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} /></svg>
    </button>
  );
  return (
    <div className="scroll" style={{ padding: "12px 20px 24px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        {arrow(-1)}<h2 aria-live="polite" style={{ margin: 0, font: "900 20px var(--display)", letterSpacing: "-.04em" }}>{monthName(mk)}</h2>{arrow(1)}
      </div>
      <div role="grid" aria-label={`Estrenos de ${monthName(mk)}`} style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
        {["L", "M", "X", "J", "V", "S", "D"].map(w => <div key={w} aria-hidden style={{ textAlign: "center", font: "800 10.5px var(--sans)", color: "var(--mid)", paddingBottom: 4 }}>{w}</div>)}
        {cells.map((d, k) => {
          if (!d) return <div key={`e${k}`} />;
          const list = byDay.get(d) ?? [], first = list.find(i => i.media.poster) ?? list[0], on = sel === d, isT = d === t;
          return (
            <button key={d} className="tap" role="gridcell" aria-selected={on} aria-label={`${fullDay(d)}${list.length ? `, ${list.length} estreno${list.length === 1 ? "" : "s"}` : ""}`} onClick={() => setDay(on ? null : d)}
              style={{ position: "relative", height: 62, borderRadius: 10, overflow: "hidden", background: list.length ? "var(--raised)" : "transparent", boxShadow: on ? "inset 0 0 0 2px var(--ink)" : "none", color: "var(--ink)" }}>
              {first?.media.poster && <img src={IMG(first.media.poster, "w92") ?? undefined} alt="" style={{ position: "absolute", inset: "20px 5px 5px", width: "calc(100% - 10px)", height: "calc(100% - 25px)", objectFit: "cover", borderRadius: 6 }} />}
              {list.length > 1 && <span style={{ position: "absolute", right: 3, bottom: 3, padding: "0 4px", borderRadius: 5, background: "var(--fire)", color: "#fff", font: "800 9px/14px var(--sans)" }}>+{list.length - 1}</span>}
              <span style={{ position: "absolute", top: 3, left: 4, minWidth: 18, height: 18, borderRadius: 9, font: "800 11.5px/18px var(--sans)", textAlign: "center", background: isT ? "var(--fire)" : "transparent", color: isT ? "#fff" : d < t ? "var(--low)" : "var(--ink)" }}>{Number(d.slice(8))}</span>
            </button>
          );
        })}
      </div>
      {items === null ? <div className="skel" style={{ height: 120, marginTop: 16 }} /> : sel ? (
        <section style={{ marginTop: 16, padding: "4px 14px", borderRadius: 18, background: "var(--card)", border: "1px solid var(--line)" }}>
          <h3 style={{ margin: "10px 0 6px", font: "800 12.5px var(--sans)", color: "var(--mid)" }}>{fullDay(sel)}</h3>
          {(byDay.get(sel) ?? []).length ? (byDay.get(sel) ?? []).map(i => <AgendaRow key={`${i.media.type}-${i.media.id}-${i.label}`} i={i} />)
            : <p className="muted" style={{ fontSize: 13.5, margin: "0 0 12px" }}>{tab === "mio" ? "No sale nada de lo tuyo este día." : "No hay estrenos este día."}</p>}
        </section>
      ) : <p className="muted" style={{ fontSize: 13, textAlign: "center", margin: "16px 0 0" }}>Toca un día para ver qué sale.</p>}
      {tab === "mio" && <p className="muted" style={{ fontSize: 12, textAlign: "center", margin: "14px 0 0" }}>En «Lo tuyo» salen los próximos capítulos de lo que sigues y lo de tu radar.</p>}
    </div>
  );
}

// ─── Buzón de avisos ────────────────────────────────────────────────────────

const ago = (t: number) => {
  const s = (Date.now() - t) / 1000;
  if (s < 3600) return `Hace ${Math.max(1, Math.round(s / 60))} min`;
  if (s < 86400) return `Hace ${Math.round(s / 3600)} h`;
  const d = Math.round(s / 86400);
  return d === 1 ? "Ayer" : `Hace ${d} días`;
};

export function Avisos() {
  const { inbox, markInboxRead, open, go, refreshPlans, refreshNights, answerPlan, setListId, setNightId, notify } = useHype();
  const [seen] = useState(() => new Set(inbox.filter(x => x.read).map(x => x.id)));
  const [busy, setBusy] = useState<number | null>(null);
  useEffect(() => { refreshPlans(); refreshNights(); }, [refreshPlans, refreshNights]);
  useEffect(() => () => markInboxRead(), [markInboxRead]);
  const toList = (id?: string | null) => { if (id) { setListId(id); go("lista"); } };
  const reply = async (n: InboxItem, yes: boolean) => {
    if (!n.planId || busy) return;
    setBusy(n.planId);
    const r = await answerPlan(n.planId, yes);
    setBusy(null);
    if (!r) { notify({ title: "No se ha podido contestar", text: "Revisa la conexión." }); return; }
    notify(yes ? { title: "¡Te apuntas!", text: `Le avisamos a ${n.who?.name ?? "tu amigo"}. Ya está en vuestra lista.`, onTap: () => toList(r.listId) } : { title: "Le diremos que otro día" });
  };
  const unread = inbox.some(x => !x.read);

  const action = (n: InboxItem) => {
    if (n.kind === "plan") {
      if (!n.answer) return (
        <span style={{ display: "flex", gap: 8, marginTop: 9 }}>
          <button className="tap" disabled={busy === n.planId} onClick={() => reply(n, true)} style={{ ...btn(true), marginTop: 0 }}>¡Me apunto!</button>
          <button className="tap" disabled={busy === n.planId} onClick={() => reply(n, false)} style={{ ...btn(false), marginTop: 0 }}>Otro día</button>
        </span>
      );
      return n.answer === "si"
        ? <button className="tap" onClick={() => toList(n.listId)} style={btn(false)}>Te apuntaste · Ver la lista</button>
        : <span className="muted" style={{ display: "block", marginTop: 8, font: "700 12px var(--sans)" }}>Dijiste «otro día»</span>;
    }
    if (n.kind === "noche" && n.nightId) return <button className="tap" onClick={() => { setNightId(n.nightId!); go("noche"); }} style={btn(true)}>Entrar a votar</button>;
    if (n.kind === "valorar" && n.media) return <button className="tap" onClick={() => open({ ...n.media! })} style={btn(true)}>Ponerle nota</button>;
    if (n.kind === "respuesta") return n.listId ? <button className="tap" onClick={() => toList(n.listId)} style={btn(false)}>Ver la lista</button> : null;
    if (n.kind === "llega" && n.provider && n.media) {
      const href = providerLink(n.provider, n.media.title);
      if (href) return <a href={href} target="_blank" rel="noopener noreferrer" style={btn(true)}>Ver en {n.provider.name} ↗</a>;
    }
    if (n.kind === "capitulo" && n.media) return <button className="tap" onClick={() => open({ ...n.media! })} style={btn(false)}>Seguir viéndola</button>;
    if (n.kind === "seguidor") return <button className="tap" onClick={() => go("amigos")} style={btn(false)}>Ver amigos</button>;
    if (n.kind === "lista") return <button className="tap" onClick={() => go("listas")} style={btn(false)}>Ver la lista</button>;
    return null;
  };

  return (
    <div className="screen">
      <Header back title="Avisos" right={unread ? <button className="tap" onClick={markInboxRead} style={{ minHeight: 40, font: "800 12.5px var(--sans)", color: "var(--fire-2)" }}>Marcar todo leído</button> : undefined} />
      <div className="scroll" style={{ padding: "0 20px 24px" }}>
        {!inbox.length ? (
          <div style={{ display: "grid", placeItems: "center", textAlign: "center", padding: "60px 20px" }}>
            <span style={{ width: 64, height: 64, borderRadius: "50%", display: "grid", placeItems: "center", background: "rgba(255,90,31,.14)", color: "var(--fire-2)" }}><span style={{ width: 28, height: 28, display: "grid" }}>{I.bell}</span></span>
            <div className="h2" style={{ fontSize: 18, marginTop: 16 }}>Sin avisos todavía</div>
            <p className="muted" style={{ fontSize: 14, lineHeight: 1.5, margin: "8px 0 0" }}>Aquí verás cuando algo de tu radar llegue a tus plataformas, los capítulos nuevos de lo que sigues y los estrenos de mañana.</p>
          </div>
        ) : inbox.map(n => {
          const fresh = !seen.has(n.id) && !n.read;
          return (
            <div key={n.id} style={{ display: "flex", gap: 12, padding: "14px 0", borderTop: "1px solid var(--line)" }}>
              <span style={{ width: 46, flexShrink: 0, position: "relative" }}>
                {n.who ? <Avatar name={n.who.name} hue={n.who.hue} src={n.who.avatar} size={46} /> : n.media ? <Poster m={n.media} width={46} /> : (
                  <span style={{ width: 46, height: 46, borderRadius: "50%", display: "grid", placeItems: "center", background: "var(--raised)", color: "var(--fire-2)" }}><span style={{ width: 22, height: 22, display: "grid" }}>{n.kind === "seguidor" ? I.user : I.bell}</span></span>
                )}
                {n.provider && <span style={{ position: "absolute", right: -6, bottom: -6 }}><ProviderBadge p={n.provider} size={22} /></span>}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  {fresh && <span aria-label="Nuevo" style={{ width: 8, height: 8, borderRadius: 4, background: "var(--fire)", flexShrink: 0 }} />}
                  <b style={{ font: "800 14.5px var(--sans)" }}>{n.title}</b>
                </div>
                <div style={{ fontSize: 13.5, lineHeight: 1.4, color: "var(--mid)", marginTop: 3 }}>{n.text}</div>
                <div className="muted" style={{ font: "600 11.5px var(--sans)", marginTop: 5 }}>{ago(n.at)}</div>
                {action(n)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const btn = (primary: boolean) => ({
  display: "inline-flex", alignItems: "center", marginTop: 9, minHeight: 34, padding: "0 13px", borderRadius: 999, textDecoration: "none",
  background: primary ? "var(--flame-deep)" : "var(--raised)", color: "#fff", font: "800 12px var(--sans)",
}) as const;
