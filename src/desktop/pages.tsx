import { LANG, LANGS, setLang, tr, fmtDate } from "../i18n";
// Páginas de la versión de escritorio: pensadas para pantalla grande (no son las del móvil estiradas)
import { useCallback, useEffect, useMemo, useState } from "react";
import { IMG, details, providerLink, upcomingMonth, whereToWatch } from "../api";
import { keyOf, useHype } from "../store";
import type { Detail, Media, MediaType, Provider, RadarItem } from "../types";
import { CATEGORIES, catName } from "../genres";
import { NO_FILTERS, RUNTIMES, YEARS, countFilters, runSearch, type Filters } from "../lib/filters";
import { FiltersPanel } from "../screens/Home";
import { HypePeopleRow, PeopleRow } from "../screens/Descubrir";
import { I, Poster, ProviderBadge } from "../components/ui";
import { Avatar, GENRE_NAME } from "../screens/Social";
import { PeoplePicker, PersonRow, usePeopleSearch, useFriends, type Person, FollowButton } from "../components/People";
import { PrivacyPicker } from "../screens/Tu";
import { AddHere } from "../screens/Listas";
import { Avisos, fullDay, monthKey, monthName, nextMonth } from "../screens/Agenda";
import { dayLabel, myAgenda, today, type AgendaItem } from "../lib/agenda";
import { disablePush, enablePush, pushState, sendTestPush, type PushState } from "../lib/push";
import { Card, Preview, Skel, useHover } from "./common";
import { radarStatus } from "../screens/Home";

const FLAME = "M12 2.5c2.2 4.3 6.5 6.4 6.5 11.6a6.5 6.5 0 0 1-13 0c0-3.2 1.8-5.3 3.2-6.4.1 2 1 3.3 2.3 3.6-.4-3.3.1-6.3 1-8.8z";
const Flames = ({ n, s = 13 }: { n?: number; s?: number }) => n
  ? <span style={{ display: "inline-flex", gap: 1 }}>{[1, 2, 3, 4, 5].map(i => <svg key={i} width={s} height={s} viewBox="0 0 24 24" aria-hidden><path d={FLAME} fill={i <= n ? "var(--fire)" : "rgba(255,243,236,.16)"} /></svg>)}</span>
  : <span className="muted" style={{ font: "700 11.5px var(--sans)" }}>{tr("Sin nota")}</span>;
const Switch = ({ on }: { on: boolean }) => (
  <span style={{ width: 42, height: 24, borderRadius: 12, padding: 3, boxSizing: "border-box", flexShrink: 0, background: on ? "var(--flame-deep)" : "var(--raised)", transition: "background .2s" }}>
    <span style={{ display: "block", width: 18, height: 18, borderRadius: 9, background: "#fff", transform: `translateX(${on ? 18 : 0}px)`, transition: "transform .2s" }} />
  </span>
);
const hueOf = (s: string) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;

function PageHead({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  return (
    <div className="d-phead">
      <div><h1 className="d-h1">{title}</h1>{sub && <p className="muted" style={{ margin: "8px 0 0", fontSize: 15 }}>{sub}</p>}</div>
      {right && <div style={{ marginLeft: "auto", display: "flex", gap: 10, alignItems: "center" }}>{right}</div>}
    </div>
  );
}

// ─── Buscar ─────────────────────────────────────────────────────────────────
let lastDQ = "";
let lastDF: Filters = NO_FILTERS;
export function DeskBuscar() {
  const { onlyMine, myPlatforms } = useHype();
  const hv = useHover();
  const [q, setQ0] = useState(lastDQ);
  const setQ = (v: string) => { lastDQ = v; setQ0(v); };
  const [f, setF0] = useState<Filters>(lastDF);
  const setF = (v: Filters) => { lastDF = v; setF0(v); };
  const [open, setOpen] = useState(false);
  const [res, setRes] = useState<Media[] | null>(null);
  const [page, setPage] = useState(1);
  const mine = onlyMine && myPlatforms.length ? myPlatforms : null;
  const n = countFilters(f) + Number(!!mine);
  useEffect(() => {
    let alive = true;
    setRes(null); setPage(1);
    const t = setTimeout(() => runSearch(q, f, mine).then(r => { if (alive) setRes(r); }).catch(() => setRes([])), q ? 320 : 0);
    return () => { alive = false; clearTimeout(t); };
  }, [q, f, mine?.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const more = async () => { const r = await runSearch(q, f, mine, page + 1).catch(() => [] as Media[]); setRes(p => { const seen = new Set((p ?? []).map(keyOf)); return [...(p ?? []), ...r.filter(m => !seen.has(keyOf(m)))]; }); setPage(page + 1); };
  const chips: { label: string; off: () => void }[] = [
    ...(mine ? [{ label: tr("Mis plataformas"), off: () => {} }] : []),
    ...(f.type !== "all" ? [{ label: f.type === "tv" ? tr("Series") : tr("Pelis"), off: () => setF({ ...f, type: "all" }) }] : []),
    ...f.cats.map(k => ({ label: catName(CATEGORIES.find(c => c.key === k)) || k, off: () => setF({ ...f, cats: f.cats.filter(x => x !== k) }) })),
    ...(f.years ? [{ label: YEARS.find(y => y.key === f.years)?.label ?? "", off: () => setF({ ...f, years: null }) }] : []),
    ...(f.minRating ? [{ label: `★ +${f.minRating}`, off: () => setF({ ...f, minRating: 0 }) }] : []),
    ...(f.maxRuntime ? [{ label: RUNTIMES.find(r => r.v === f.maxRuntime)?.label ?? "", off: () => setF({ ...f, maxRuntime: 0 }) }] : []),
  ];
  return (
    <div className="d-page d-pad" style={{ paddingTop: 110 }}>
      <div style={{ display: "flex", gap: 12, position: "relative" }}>
        <div className="d-bigsearch" style={{ flex: 1 }}>
          <span style={{ width: 26, height: 26, display: "grid", color: "var(--low)" }}>{I.search}</span>
          <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder={tr("Busca una serie, una peli, un actor…")} aria-label={tr("Buscar series, pelis y gente")} />
          {q && <button className="tap" onClick={() => setQ("")} aria-label={tr("Borrar")} style={{ width: 22, height: 22, display: "grid", color: "var(--low)" }}>{I.close}</button>}
        </div>
        <button className="tap d-filterbtn" onClick={() => setOpen(o => !o)} aria-expanded={open} data-on={n > 0}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
          {tr("Filtros")}{n > 0 && <span className="d-badge" style={{ position: "static" }}>{n}</span>}
        </button>
        {open && (
          <>
            <div style={{ position: "fixed", inset: 0, zIndex: 20 }} onClick={() => setOpen(false)} />
            <div className="d-filterpop app"><div className="scroll" style={{ padding: 22 }}><FiltersPanel f={f} setF={setF} close={() => setOpen(false)} results={res?.length ?? null} /></div></div>
          </>
        )}
      </div>
      {chips.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>{chips.map(c => <span key={c.label} className="chip on" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>{c.label}{c.label !== "Mis plataformas" && <button className="tap" onClick={c.off} aria-label={tr("Quitar {0}", c.label)} style={{ width: 14, height: 14, display: "grid" }}>{I.close}</button>}</span>)}</div>}
      {q.trim() && <div className="d-people"><HypePeopleRow query={q} /><PeopleRow query={q} /></div>}
      <div className="d-row-head" style={{ padding: 0, marginTop: 26 }}>
        <h2>{q.trim() ? tr("Resultados para «{0}»", q.trim()) : n ? tr("Con tus filtros") : tr("Lo que más se está viendo")}</h2>
        {res && <span className="muted">{res.length}{mine ? tr(" en tus plataformas") : ""}</span>}
      </div>
      <div className="d-grid">
        {res === null ? <Skel n={14} w={0} /> : res.length ? res.map(m => <Card key={keyOf(m)} m={m} onHover={hv} width={0} />)
          : <div className="muted" style={{ gridColumn: "1 / -1", padding: "40px 0", fontSize: 15 }}>{q.trim() ? tr("No encontramos «{0}»{1}.", q, n ? " con estos filtros" : "") : tr("No hay nada con estos filtros.")}</div>}
      </div>
      {!q.trim() && n > 0 && (res?.length ?? 0) >= 16 && <div style={{ display: "grid", placeItems: "center", marginTop: 24 }}><button className="tap d-btn ghost" onClick={more}>{tr("Ver más")}</button></div>}
      {hv.h && <Preview h={hv.h} close={() => hv.setH(null)} />}
    </div>
  );
}

// ─── Radar ──────────────────────────────────────────────────────────────────
export function DeskRadar() {
  const { radar, avail, myPlatforms, checkRadar, removeFromRadar, open, progress, watched, go, setListId, cloud, user } = useHype();
  const hv = useHover();
  const [big, setBig] = useState<Record<string, Detail>>({});
  const [agenda, setAgenda] = useState<AgendaItem[] | null>(null);
  const [lists, setLists] = useState<{ id: string; name: string; n: number }[]>([]);
  useEffect(() => {
    checkRadar();
    myAgenda(radar, progress, watched).then(a => setAgenda(a.filter(i => !i.out).slice(0, 6))).catch(() => setAgenda([]));
    if (cloud && user) cloud.from("lists").select("id,name,list_items(id)").order("created_at", { ascending: false }).limit(6).then(({ data }) => setLists((data ?? []).map((l: any) => ({ id: l.id, name: l.name, n: l.list_items.length }))));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = radar.map(r => ({ r, st: radarStatus(r, avail[keyOf(r)], myPlatforms) }));
  const ready = rows.filter(x => x.st.ok), waiting = rows.filter(x => !x.st.ok);
  useEffect(() => { ready.slice(0, 12).forEach(({ r }) => { if (!big[keyOf(r)]) details(r.type, r.id).then(d => setBig(b => ({ ...b, [keyOf(r)]: d }))).catch(() => {}); }); }, [ready.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const ownOf = (r: RadarItem) => (avail[keyOf(r)] ?? []).find(p => myPlatforms.includes(p.id));

  return (
    <div className="d-page d-pad" style={{ paddingTop: 110 }}>
      <PageHead title={tr("Tu radar")} sub={radar.length ? tr("{0} de {1} ya se pueden ver en tus plataformas", ready.length, radar.length) : undefined} />
      {!radar.length ? (
        <div className="d-empty"><span style={{ width: 44, height: 44, display: "grid", color: "var(--fire-2)" }}>{I.flame}</span><h2>{tr("Nada en el radar todavía")}</h2><p>{tr("Guarda las series y pelis que te dan hype y te diremos dónde verlas y cuándo llegan.")}</p><button className="tap d-btn fire" onClick={() => go("buscar")}>{tr("Buscar algo")}</button></div>
      ) : (
        <div className="d-split">
          <div style={{ display: "grid", gap: 34, minWidth: 0 }}>
            {ready.length > 0 && (
              <section>
                <div className="d-row-head" style={{ padding: 0 }}><h2>{tr("Ya puedes verla")}</h2></div>
                <div className="d-wides">
                  {ready.map(({ r }) => {
                    const d = big[keyOf(r)], p = ownOf(r), href = p ? providerLink(p, r.title) : undefined;
                    return (
                      <article key={keyOf(r)} className="d-wide2" onMouseEnter={e => hv.enter(r, e.currentTarget)} onMouseLeave={hv.leave}>
                        <button className="tap" onClick={() => open(r)} aria-label={r.title} style={{ position: "absolute", inset: 0 }}>
                          {d?.backdrop ? <img src={IMG(d.backdrop, "w780") ?? undefined} alt="" /> : r.poster ? <img src={IMG(r.poster, "w342") ?? undefined} alt="" /> : null}
                        </button>
                        <div className="d-wide2-info">
                          {p && <span className="d-pill" style={{ display: "inline-flex", alignItems: "center", gap: 6, paddingLeft: 4 }}><ProviderBadge p={p} size={18} />{tr("Ya en")} {p.name}</span>}
                          <b>{r.title}</b>
                          <div style={{ display: "flex", gap: 8 }}>
                            {href && <a className="d-btn light sm" href={href} target="_blank" rel="noopener noreferrer">{tr("Ver ↗")}</a>}
                            <button className="tap d-btn ghost sm" onClick={() => removeFromRadar(r)}>{tr("Quitar")}</button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}
            {waiting.length > 0 && (
              <section>
                <div className="d-row-head" style={{ padding: 0 }}><h2>{tr("Esperando a que llegue")}</h2><span className="muted">{tr("Te avisamos al móvil en cuanto esté")}</span></div>
                <div className="d-grid">
                  {waiting.map(({ r, st }) => (
                    <div key={keyOf(r)} className="d-hoverx">
                      <Card m={r} onHover={hv} width={0} tag={st} />
                      <button className="tap d-x" onClick={() => removeFromRadar(r)} aria-label={tr("Quitar {0} del radar", r.title)}><span style={{ width: 14, height: 14, display: "grid" }}>{I.close}</span></button>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
          <aside className="d-side">
            <div className="d-box">
              <div className="d-box-head"><h3>{tr("Próximos estrenos")}</h3><button className="tap d-link" onClick={() => go("calendario")}>{tr("Calendario")}</button></div>
              {agenda === null ? <div className="skel" style={{ height: 120 }} /> : !agenda.length ? <p className="muted" style={{ fontSize: 13.5, margin: 0 }}>{tr("Nada a la vista de lo que sigues.")}</p> : agenda.map(a => (
                <button key={`${keyOf(a.media)}-${a.date}`} className="tap d-mini" onClick={() => open(a.media)}>
                  <span style={{ width: 38 }}><Poster m={a.media} width={38} /></span>
                  <span style={{ flex: 1, minWidth: 0 }}><b>{a.media.title}</b><small>{a.label}</small></span>
                  <span className="d-date">{dayLabel(a.date)}</span>
                </button>
              ))}
            </div>
            {cloud && user && (
              <div className="d-box">
                <div className="d-box-head"><h3>{tr("Tus listas")}</h3><button className="tap d-link" onClick={() => go("listas")}>{tr("Ver todas")}</button></div>
                {!lists.length ? <p className="muted" style={{ fontSize: 13.5, margin: 0 }}>{tr("Aún no tienes listas.")}</p> : lists.map(l => (
                  <button key={l.id} className="tap d-mini" onClick={() => { setListId(l.id); go("lista"); }}>
                    <span style={{ width: 38, height: 38, borderRadius: 10, display: "grid", placeItems: "center", background: "rgba(255,90,31,.14)", color: "var(--fire-2)" }}><span style={{ width: 18, height: 18, display: "grid" }}>{I.list}</span></span>
                    <span style={{ flex: 1 }}><b>{l.name}</b><small>{l.n} {tr("título")}{l.n === 1 ? "" : "s"}</small></span>
                  </button>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}
      {hv.h && <Preview h={hv.h} close={() => hv.setH(null)} />}
    </div>
  );
}

// ─── Listas ─────────────────────────────────────────────────────────────────
type ListRow = { id: string; owner: string; name: string; list_members: { user_id: string }[]; list_items: { poster: string | null; tmdb_id: number; watched: boolean }[] };
export function DeskListas() {
  const { cloud, user, go, setListId, notify } = useHype();
  const [lists, setLists] = useState<ListRow[] | null>(null);
  const [P, setP] = useState<Map<string, Person>>(new Map());
  const [name, setName] = useState("");
  const load = useCallback(async () => {
    if (!cloud) return;
    const { data, error } = await cloud.from("lists").select("*, list_members(user_id), list_items(poster, tmdb_id, watched)").order("created_at", { ascending: false });
    if (error) { setLists([]); return; }
    setLists((data ?? []) as ListRow[]);
    const ids = [...new Set((data ?? []).flatMap((l: any) => l.list_members.map((m: any) => m.user_id)))];
    if (ids.length) cloud.from("public_profiles").select("*").in("id", ids).then(({ data: ps }) => setP(new Map((ps ?? []).map((p: any) => [p.id, p]))));
  }, [cloud]);
  useEffect(() => { load(); }, [load]);
  if (!cloud || !user) return <div className="d-page d-pad" style={{ paddingTop: 110 }}><PageHead title={tr("Tus listas")} sub={tr("Necesitas una cuenta para tener listas.")} /></div>;
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const { data, error } = await cloud.from("lists").insert({ name: name.trim().slice(0, 40) }).select().single();
    if (error || !data) { notify({ title: tr("No se ha podido crear") }); return; }
    setName(""); setListId(data.id); go("lista");
  };
  return (
    <div className="d-page d-pad" style={{ paddingTop: 110 }}>
      <PageHead title={tr("Tus listas")} sub={tr("Para ver en pareja, con la cuadrilla o tus pendientes. Las compartidas las editáis entre todos.")} />
      <div className="d-lists">
        <form className="d-listcard new" onSubmit={create}>
          <span style={{ width: 52, height: 52, borderRadius: 16, display: "grid", placeItems: "center", background: "rgba(255,90,31,.16)", color: "var(--fire-2)" }}><span style={{ width: 24, height: 24, display: "grid" }}>{I.plus}</span></span>
          <b>{tr("Nueva lista")}</b>
          <input value={name} onChange={e => setName(e.target.value)} maxLength={40} placeholder={tr("Ej.: Para ver con Jon")} aria-label={tr("Nombre de la lista")} />
          <button type="submit" className="tap d-btn fire sm" disabled={!name.trim()} style={{ opacity: name.trim() ? 1 : 0.5 }}>{tr("Crear")}</button>
        </form>
        {lists === null ? [0, 1, 2].map(i => <div key={i} className="skel" style={{ height: 300, borderRadius: 22 }} />) : lists.map(l => {
          const others = l.list_members.map(m => m.user_id).filter(x => x !== user.id);
          const mine = l.owner === user.id;
          const del = async (e: React.MouseEvent) => {
            e.stopPropagation();
            if (!window.confirm(mine ? tr("¿Borrar «{0}»? Se borrará para todos los que están en ella.", l.name) : tr("¿Salir de «{0}»?", l.name))) return;
            const { error } = mine ? await cloud.from("lists").delete().eq("id", l.id) : await cloud.from("list_members").delete().eq("list_id", l.id).eq("user_id", user.id);
            notify(error ? { title: tr("No se ha podido") } : { title: mine ? tr("Lista borrada") : tr("Has salido de la lista") });
            load();
          };
          return (
            <div key={l.id} className="d-hoverx" style={{ display: "grid" }}>
            <span role="button" tabIndex={0} className="tap d-x" onClick={del} onKeyDown={e => e.key === "Enter" && del(e as unknown as React.MouseEvent)} aria-label={mine ? tr("Borrar {0}", l.name) : tr("Salir de {0}", l.name)} title={mine ? tr("Borrar la lista") : tr("Salir de la lista")} style={{ top: 12, right: 12, zIndex: 3 }}><span style={{ width: 14, height: 14, display: "grid" }}>{I.close}</span></span>
            <button className="tap d-listcard" onClick={() => { setListId(l.id); go("lista"); }}>
              <div className="d-collage">{[0, 1, 2, 3].map(k => { const it = l.list_items[k]; return it ? <Poster key={k} m={{ id: it.tmdb_id, title: "", poster: it.poster }} /> : <span key={k} style={{ background: "var(--raised)", borderRadius: 10 }} />; })}</div>
              <b>{l.name}</b>
              <span className="muted" style={{ fontSize: 13 }}>{tr("{0} títulos · {1} pendientes", l.list_items.length, l.list_items.filter(i => !i.watched).length)}</span>
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ display: "flex" }}>{l.list_members.slice(0, 4).map((m, i) => { const p = P.get(m.user_id); return <span key={m.user_id} style={{ marginLeft: i ? -8 : 0, borderRadius: "50%", boxShadow: "0 0 0 2px var(--card)" }}><Avatar name={p?.name ?? "?"} hue={p?.hue ?? 20} src={p?.avatar} size={26} /></span>; })}</span>
                <span style={{ font: "700 12.5px var(--sans)", color: others.length ? "var(--fire-2)" : "var(--low)" }}>{others.length ? tr("Con {0}{1}", others.map(o => P.get(o)?.name ?? tr("Alguien")).slice(0, 2).join(tr(" y ")), others.length > 2 ? tr(" y {0} más", others.length - 2) : "") : tr("Solo tú")}</span>
              </span>
            </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

type Item = { id: number; tmdb_id: number; media_type: MediaType; title: string; year: string | null; poster: string | null; added_by: string | null; watched: boolean };
export function DeskLista() {
  const { cloud, user, listId, open, notify, back, myPlatforms, seenLocal } = useHype();
  const hv = useHover();
  const [list, setList] = useState<{ id: string; name: string; owner: string } | null>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [members, setMembers] = useState<string[]>([]);
  const [P, setP] = useState<Map<string, Person>>(new Map());
  const [tab, setTab] = useState<"pend" | "vistas">("pend");
  const [pick, setPick] = useState<Item | null>(null);
  const [adding, setAdding] = useState(false);
  const [finding, setFinding] = useState(false);
  const [where, setWhere] = useState<Record<string, Provider | null>>({});
  const load = useCallback(async () => {
    if (!cloud || !listId) return;
    const [{ data: l }, { data: its }, { data: mem }] = await Promise.all([
      cloud.from("lists").select("id,name,owner").eq("id", listId).maybeSingle(),
      cloud.from("list_items").select("*").eq("list_id", listId).order("added_at", { ascending: false }),
      cloud.from("list_members").select("user_id").eq("list_id", listId),
    ]);
    setList(l ?? null); setItems((its ?? []) as Item[]);
    const ids = (mem ?? []).map((m: any) => m.user_id); setMembers(ids);
    const all = [...new Set([...ids, ...(its ?? []).map((i: any) => i.added_by).filter(Boolean)])];
    if (all.length) cloud.from("public_profiles").select("*").in("id", all).then(({ data }) => setP(new Map((data ?? []).map((p: any) => [p.id, p]))));
  }, [cloud, listId]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { items?.filter(i => !i.watched).slice(0, 30).forEach(it => { const k = `${it.media_type}-${it.tmdb_id}`; if (!(k in where)) whereToWatch(it.media_type, it.tmdb_id).then(w => setWhere(x => ({ ...x, [k]: w.stream.find(p => myPlatforms.includes(p.id)) ?? null }))).catch(() => {}); }); }, [items]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!cloud || !user) return null;
  if (items === null) return <div className="d-page d-pad" style={{ paddingTop: 110 }}><div className="skel" style={{ height: 400 }} /></div>;
  if (!list) return <div className="d-page d-pad" style={{ paddingTop: 110 }}><PageHead title={tr("Lista")} sub={tr("Esta lista ya no existe o no estás en ella.")} /></div>;
  const pend = items.filter(i => !i.watched), seen = items.filter(i => i.watched);
  const shown = tab === "pend" ? pend : seen;
  const toggleSeen = async (it: Item) => {
    const yes = !it.watched;
    setItems(xs => xs!.map(x => (x.id === it.id ? { ...x, watched: yes } : x)));
    const { error } = await cloud.rpc("list_item_seen", { i: it.id, yes });
    if (error) await cloud.from("list_items").update({ watched: yes }).eq("id", it.id);
    else if (yes) { seenLocal({ id: it.tmdb_id, type: it.media_type, title: it.title, poster: it.poster, minutes: it.media_type === "movie" ? 110 : 360 }); notify({ title: members.length > 1 ? tr("Vista por todos") : tr("Vista"), text: tr("Apuntada en «Lo que has visto».") }); }
  };
  const remove = async (it: Item) => { setItems(xs => xs!.filter(x => x.id !== it.id)); await cloud.from("list_items").delete().eq("id", it.id); };
  const share = async () => {
    const url = `${location.origin}/app?lista=${list.id}`;
    try { await navigator.clipboard.writeText(tr("Únete a mi lista «{0}» en HYPE: {1}", list.name, url)); notify({ title: tr("Enlace copiado"), text: tr("Pégalo en WhatsApp o donde quieras.") }); } catch { notify({ title: url }); }
  };
  const asMedia = (i: Item): Media => ({ id: i.tmdb_id, type: i.media_type, title: i.title, year: i.year ?? undefined, poster: i.poster });
  return (
    <div className="d-page d-pad" style={{ paddingTop: 100 }}>
      <button className="tap d-link" onClick={back} style={{ marginBottom: 14 }}>{tr("← Volver")}</button>
      <div className="d-split" style={{ gridTemplateColumns: "340px 1fr" }}>
        <aside className="d-side" style={{ position: "sticky", top: 96 }}>
          <div className="d-box">
            <h1 className="d-h1" style={{ fontSize: 30 }}>{list.name}</h1>
            <div style={{ display: "grid", gap: 2 }}>{members.map(m => { const p = P.get(m); return <PersonRow key={m} p={{ id: m, name: m === user.id ? tr("Tú") : p?.name ?? "…", hue: p?.hue ?? 20, avatar: p?.avatar }} sub={m === list.owner ? tr("La creó") : undefined} />; })}</div>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="tap d-btn ghost sm" onClick={share} style={{ flex: 1 }}><span style={{ width: 16, height: 16, display: "grid" }}>{I.share}</span>{tr("Copiar enlace")}</button>
              <button className="tap d-btn ghost sm" onClick={() => setAdding(true)} style={{ flex: 1 }}><span style={{ width: 16, height: 16, display: "grid" }}>{I.search}</span>{tr("Añadir gente")}</button>
            </div>
            <button className="tap d-btn fire sm" onClick={() => setFinding(true)}>{tr("+ Añadir a la lista")}</button>
          </div>
          <div className="d-box" style={{ background: "linear-gradient(140deg, rgba(255,90,31,.25), rgba(255,90,31,.05))", borderColor: "rgba(255,90,31,.35)" }}>
            <h3 style={{ margin: 0, font: "800 17px var(--display)" }}>{tr("¿No os decidís?")}</h3>
            {pick ? (
              <button className="tap" onClick={() => open(asMedia(pick))} style={{ display: "flex", gap: 12, alignItems: "center", textAlign: "left", color: "var(--ink)" }}>
                <span style={{ width: 60 }}><Poster m={asMedia(pick)} width={60} /></span>
                <span><span className="label" style={{ color: "var(--flash)" }}>{tr("Hoy toca")}</span><b style={{ display: "block", font: "800 16px var(--sans)", marginTop: 4 }}>{pick.title}</b></span>
              </button>
            ) : <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>{tr("Te elegimos una de las pendientes al azar.")}</p>}
            <button className="tap d-btn fire" disabled={!pend.length} onClick={() => setPick(pend[Math.floor(Math.random() * pend.length)])} style={{ justifyContent: "center" }}><span style={{ width: 18, height: 18, display: "grid" }}>{I.dice}</span>{pick ? tr("Otra al azar") : tr("Elegir una al azar")}</button>
          </div>
          <button className="tap" onClick={async () => {
            const mine = list.owner === user.id;
            if (!window.confirm(mine ? tr("¿Borrar «{0}»? Se borrará para todos los que están en ella.", list.name) : tr("¿Salir de «{0}»?", list.name))) return;
            const { error } = mine ? await cloud.from("lists").delete().eq("id", list.id) : await cloud.from("list_members").delete().eq("list_id", list.id).eq("user_id", user.id);
            if (error) { notify({ title: tr("No se ha podido") }); return; }
            notify({ title: mine ? tr("Lista borrada") : tr("Has salido de la lista") }); back();
          }} style={{ minHeight: 40, color: "#ff8a98", font: "700 13.5px var(--sans)" }}>{list.owner === user.id ? tr("Borrar la lista") : tr("Salir de la lista")}</button>
        </aside>
        <section>
          <div className="d-filters" style={{ marginTop: 0 }}>
            <div className="d-seg" style={{ width: 300, gridTemplateColumns: "1fr 1fr" }}>
              <button className="tap" aria-pressed={tab === "pend"} onClick={() => setTab("pend")}>{tr("Pendientes")} {pend.length}</button>
              <button className="tap" aria-pressed={tab === "vistas"} onClick={() => setTab("vistas")}>{tr("Vistas")} {seen.length}</button>
            </div>
            <span className="muted" style={{ marginLeft: "auto", fontSize: 13 }}>{tr("Para añadir, abre cualquier ficha y pulsa «+»")}</span>
          </div>
          {!shown.length ? <div className="d-empty" style={{ padding: 50 }}><p>{tab === "pend" ? tr("Nada pendiente. Busca algo y añádelo desde su ficha.") : tr("Aún no habéis visto nada de esta lista.")}</p></div> : (
            <div className="d-grid">
              {shown.map(it => {
                const prov = where[`${it.media_type}-${it.tmdb_id}`];
                const by = it.added_by === user.id ? "ti" : P.get(it.added_by ?? "")?.name ?? "alguien";
                return (
                  <div key={it.id} className="d-hoverx" style={pick?.id === it.id ? { outline: "3px solid var(--flash)", outlineOffset: 4, borderRadius: 14 } : undefined}>
                    <Card m={asMedia(it)} onHover={hv} width={0} />
                    <button className="tap d-x" onClick={() => remove(it)} aria-label={tr("Quitar {0}", it.title)}><span style={{ width: 14, height: 14, display: "grid" }}>{I.close}</span></button>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8 }}>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <b style={{ display: "block", font: "800 13.5px var(--sans)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.title}</b>
                        <span className="muted" style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11.5, marginTop: 2 }}>{prov && <ProviderBadge p={prov} size={14} />}{tr("Añadida por")} {by}</span>
                      </span>
                      <button className="tap" onClick={() => toggleSeen(it)} aria-pressed={it.watched} style={{ minHeight: 30, padding: "0 10px", borderRadius: 999, font: "800 11.5px var(--sans)", background: it.watched ? "var(--flash)" : "var(--raised)", color: it.watched ? "var(--on-flash)" : "var(--ink)" }}>{it.watched ? tr("Vista ✓") : tr("Vista")}</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
      {finding && list && (
        <div className="d-modal d-modal-center" onClick={() => { setFinding(false); load(); }}>
          <div className="d-panel app" style={{ width: 480, height: 640, position: "relative" }} onClick={e => e.stopPropagation()}>
            <AddHere listId={list.id} listName={list.name} have={(items ?? []).map(i => `${i.media_type}-${i.tmdb_id}`)} onClose={() => { setFinding(false); load(); }} />
          </div>
        </div>
      )}
      {adding && (
        <div className="d-modal d-modal-center" onClick={() => setAdding(false)}>
          <div className="d-panel app" style={{ width: 480, height: 640 }} onClick={e => e.stopPropagation()}>
            <PeoplePicker title={tr("Añadir a «{0}»", list.name)} multi exclude={members} confirmLabel={tr("Añadir a la lista")} onClose={() => setAdding(false)}
              onDone={async ps => {
                const ok = (await Promise.all(ps.map(p => cloud.rpc("add_list_member", { l: list.id, u: p.id })))).every(r => !r.error && r.data);
                setAdding(false); notify(ok ? { title: ps.length === 1 ? tr("{0} ya está en la lista", ps[0].name) : tr("{0} personas añadidas", ps.length) } : { title: tr("No se ha podido añadir") }); load();
              }} />
          </div>
        </div>
      )}
      {hv.h && <Preview h={hv.h} close={() => hv.setH(null)} />}
    </div>
  );
}

// ─── Estrenos: el mes entero ────────────────────────────────────────────────
export function DeskEstrenos() {
  const { radar, progress, watched, open, myPlatforms } = useHype();
  const [tab, setTab] = useState<"mio" | "todo">("mio");
  const [mine, setMine] = useState<AgendaItem[] | null>(null);
  const [all, setAll] = useState<AgendaItem[] | null>(null);
  const [mk, setMk] = useState(monthKey(today()));
  const [f, setF] = useState<"all" | "tv" | "movie" | "mine">("all");
  useEffect(() => { myAgenda(radar, progress, watched).then(setMine).catch(() => setMine([])); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (tab !== "todo") return;
    setAll(null);
    let ok = true;
    upcomingMonth(mk, { type: f === "mine" ? "all" : f, providers: f === "mine" ? myPlatforms : undefined })
      .then(list => ok && setAll(list.map(m => ({ date: m.date, media: { id: m.id, type: m.type, title: m.title, poster: m.poster }, kind: m.type === "movie" ? "peli" : "serie", label: m.type === "movie" ? tr("Peli") : tr("Serie nueva") } as AgendaItem))))
      .catch(() => ok && setAll([]));
    return () => { ok = false; };
  }, [tab, mk, f, myPlatforms]);
  const list = (tab === "mio" ? mine : all)?.filter(i => monthKey(i.date) === mk) ?? null;
  const [y, m] = mk.split("-").map(Number);
  const firstDow = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const nDays = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(firstDow).fill(null), ...Array.from({ length: nDays }, (_, i) => `${mk}-${String(i + 1).padStart(2, "0")}`)];
  while (cells.length % 7) cells.push(null);
  const T = today();
  const thisMonth = mk === monthKey(T);
  return (
    <div className="d-page d-pad" style={{ paddingTop: 110 }}>
      <PageHead title={tr("Estrenos")} sub={tr("Cuándo sale lo que esperas")} right={<>
        <div className="d-seg" style={{ width: 320, gridTemplateColumns: "1fr 1fr" }}>
          <button className="tap" aria-pressed={tab === "mio"} onClick={() => setTab("mio")}>{tr("Lo tuyo")}</button>
          <button className="tap" aria-pressed={tab === "todo"} onClick={() => setTab("todo")}>{tr("Todos los estrenos")}</button>
        </div>
      </>} />
      <div style={{ display: "flex", alignItems: "center", gap: 14, margin: "0 0 18px" }}>
        <button className="tap d-round" onClick={() => setMk(nextMonth(mk, -1))} aria-label={tr("Mes anterior")}><span style={{ width: 18, height: 18, display: "grid" }}>{I.back}</span></button>
        <h2 aria-live="polite" style={{ margin: 0, minWidth: 260, textAlign: "center", font: "900 28px var(--display)", letterSpacing: "-.05em" }}>{monthName(mk)}</h2>
        <button className="tap d-round" onClick={() => setMk(nextMonth(mk, 1))} aria-label={tr("Mes siguiente")}><span style={{ width: 18, height: 18, display: "grid", transform: "rotate(180deg)" }}>{I.back}</span></button>
        {!thisMonth && <button className="tap d-link" onClick={() => setMk(monthKey(T))} style={{ marginLeft: 6 }}>{tr("Hoy")}</button>}
        {tab === "todo" && (
          <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
            {([["all", tr("Todo")], ["tv", tr("Series")], ["movie", tr("Pelis")], ...(myPlatforms.length ? [["mine", tr("Mis plataformas")]] : [])] as [typeof f, string][]).map(([k, l]) => <button key={k} className={`tap chip${f === k ? " on" : ""}`} aria-pressed={f === k} onClick={() => setF(k)}>{l}</button>)}
          </div>
        )}
      </div>
      <div className="d-cal">
        {[tr("Lun"), tr("Mar"), tr("Mié"), tr("Jue"), tr("Vie"), tr("Sáb"), tr("Dom")].map(d => <div key={d} className="d-cal-wd">{d}</div>)}
        {cells.map((d, k) => {
          if (!d) return <div key={`e${k}`} className="d-cal-day past" style={{ opacity: 0.25 }} />;
          const its = (list ?? []).filter(i => i.date === d), dt = new Date(d + "T12:00:00");
          return (
            <div key={d} className={`d-cal-day${d === T ? " today" : ""}${d < T ? " past" : ""}`}>
              <span className="d-cal-n">{dt.getDate()}</span>
              {list === null ? null : its.slice(0, 3).map(i => (
                <button key={`${keyOf(i.media)}-${i.label}`} className="tap d-cal-item" onClick={() => open(i.media)}>
                  <span style={{ width: 30, flexShrink: 0 }}><Poster m={i.media} width={30} /></span>
                  <span style={{ minWidth: 0 }}><b>{i.media.title}</b><small>{i.out ? tr("Ya está") : i.label}</small></span>
                </button>
              ))}
              {its.length > 3 && <span className="muted" style={{ fontSize: 11.5 }}>y {its.length - 3} {tr("más")}</span>}
            </div>
          );
        })}
      </div>
      {list === null && <div className="skel" style={{ height: 80, marginTop: 20 }} />}
      {list && list.length > 0 && (
        <section style={{ marginTop: 34 }}>
          <div className="d-row-head" style={{ padding: 0 }}><h2>{tab === "mio" ? tr("Lo tuyo · {0}", monthName(mk, false)) : tr("Todos los estrenos · {0}", monthName(mk, false))}</h2><span className="muted" style={{ font: "700 13px var(--sans)" }}>{list.length}</span></div>
          <div className="d-grid">{list.map(i => (
            <button key={`${keyOf(i.media)}-${i.date}-${i.label}`} className="tap" onClick={() => open(i.media)} style={{ textAlign: "left", color: "var(--ink)" }}>
              <Poster m={i.media} />
              <b style={{ display: "block", font: "800 13px var(--sans)", marginTop: 6 }}>{i.media.title}</b>
              <span className="muted" style={{ fontSize: 12 }}>{fullDay(i.date)} · {i.label}</span>
            </button>
          ))}</div>
        </section>
      )}
      {list && !list.length && <div className="d-empty" style={{ padding: 40 }}><p>{tab === "mio" ? tr("Este mes no sale nada de lo tuyo. Aquí verás los capítulos de lo que sigues y lo de tu radar.") : tr("No hemos encontrado estrenos este mes.")}</p></div>}
    </div>
  );
}

// ─── Avisos: ventanita debajo de la campana ─────────────────────────────────
export function InboxPop({ onClose }: { onClose: () => void }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);
  return (
    <div className="d-popwrap" onClick={onClose}>
      <div className="d-pop app" onClick={e => e.stopPropagation()}><Avisos /></div>
    </div>
  );
}

// ─── Tú: perfil y ajustes ───────────────────────────────────────────────────
export function DeskTu() {
  const h = useHype();
  const { user, publicName, avatar, watched, following, unfollow, myPlatforms, platformNames, go, open, cloud, notify, resetAll, deleteAccount, resetPassword, accessToken } = h;
  const [tab, setTab] = useState<"vistos" | "gustos" | "amigos" | "ajustes">("vistos");
  const items = useMemo(() => Object.values(watched).sort((a, b) => b.at - a.at), [watched]);
  const name = publicName ?? user?.email?.split("@")[0] ?? tr("Tú");
  const since = user?.created_at ? new Date(user.created_at) : null;
  const december = new Date().getMonth() === 11;
  const [vt, setVt] = useState<"todo" | MediaType>("todo");
  const [best, setBest] = useState(false);
  const genres = useMemo(() => {
    const m = new Map<string, number>();
    for (const w of items) for (const g of w.genres) { const n = GENRE_NAME.get(g); if (n) m.set(n, (m.get(n) ?? 0) + 1); }
    const total = [...m.values()].reduce((a, b) => a + b, 0) || 1;
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n, c]) => ({ n, pct: Math.round((c / total) * 100) }));
  }, [items]);
  const friends = useFriends();
  const [groups, setGroups] = useState<{ id: string; name: string; members: string[] }[]>([]);
  useEffect(() => { cloud?.from("friend_groups").select("id,name,members").order("created_at").then(({ data }) => setGroups((data as any[]) ?? [])); }, [cloud]);
  const delGroup = async (g: { id: string; name: string }) => {
    if (!cloud || !window.confirm(tr("¿Borrar el grupo «{0}»? Solo se borra el grupo, no tus amigos.", g.name))) return;
    setGroups(gs => gs.filter(x => x.id !== g.id));
    const { error } = await cloud.from("friend_groups").delete().eq("id", g.id);
    notify(error ? { title: tr("No se ha podido borrar") } : { title: tr("Grupo borrado") });
  };
  const [q, setQ] = useState("");
  const found = usePeopleSearch(q);
  // Avisos y cuenta
  const [push, setPush] = useState<PushState | null>(null);
  useEffect(() => { pushState().then(setPush).catch(() => setPush("unsupported")); }, []);
  const [confirmOut, setConfirmOut] = useState(false);
  const [delStep, setDelStep] = useState(0);

  const shown = items.filter(w => vt === "todo" || w.type === vt).sort((a, b) => (best ? (b.rating ?? 0) - (a.rating ?? 0) || b.at - a.at : b.at - a.at));
  const invite = async () => {
    const url = `${location.origin}/app?amigo=${user?.id}`;
    try { await navigator.clipboard.writeText(tr("{0} te invita a HYPE. Abre el enlace y nos seguimos: {1}", publicName ?? "HYPE", url)); notify({ title: tr("Enlace copiado"), text: tr("Pégalo en WhatsApp o donde quieras.") }); } catch { notify({ title: url }); }
  };
  const tabs = [["vistos", tr("Lo que has visto · {0}", items.length)], ["gustos", tr("Tus gustos")], ["amigos", tr("Amigos · {0}", following.length)], ["ajustes", tr("Avisos y cuenta")]] as const;

  return (
    <div className="d-page d-pad" style={{ paddingTop: 110 }}>
      <div className="d-split" style={{ gridTemplateColumns: "320px 1fr" }}>
        <aside className="d-side" style={{ position: "sticky", top: 96 }}>
          <div className="d-box" style={{ justifyItems: "center", textAlign: "center" }}>
            <Avatar name={name} hue={hueOf(name)} src={avatar} size={110} />
            <div><div style={{ font: "800 24px var(--display)", letterSpacing: "-.03em" }}>{publicName ?? tr("Sin nombre")}</div>{!publicName && <button className="tap d-link" onClick={() => go("perfil")} style={{ marginTop: 6 }}>{tr("Ponte un nombre para que te encuentren →")}</button>}<div className="muted" style={{ fontSize: 13, marginTop: 4 }}>{since ? tr("En HYPE desde {0}", fmtDate(since, { month: "long", year: "numeric" })) : ""}</div></div>
            <button className="tap d-btn ghost sm" onClick={() => go("perfil")}>{tr("Editar perfil")}</button>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, width: "100%" }}>
              {[[items.length, tr("Vistos")], [items.filter(w => w.rating).length, tr("Opiniones")], [following.length, tr("Amigos")]].map(([n, l]) => <div key={l} style={{ padding: "10px 6px", borderRadius: 14, background: "var(--raised)" }}><b style={{ display: "block", font: "900 20px var(--display)" }}>{n}</b><span className="muted" style={{ fontSize: 11.5 }}>{l}</span></div>)}
            </div>
          </div>
          {december && items.length > 0 && <button className="tap d-box" onClick={() => go("wrapped")} style={{ background: "var(--flame-deep)", border: 0, color: "#fff", textAlign: "left" }}><b style={{ font: "800 17px var(--display)" }}>{tr("Tu Wrapped")} {new Date().getFullYear()}</b><span style={{ fontSize: 13 }}>{tr("Tu año en series y pelis →")}</span></button>}
          <button className="tap d-box" onClick={invite} style={{ textAlign: "left", color: "var(--ink)" }}><b style={{ font: "800 15px var(--sans)", color: "var(--fire-2)" }}>{tr("Invitar a tu cuadrilla +")}</b><span className="muted" style={{ fontSize: 12.5 }}>{tr("Copia tu enlace: quien lo abra pasará a seguirte, y tú a él.")}</span></button>
        </aside>
        <section style={{ minWidth: 0 }}>
          <div className="d-tabs">{tabs.map(([k, l]) => <button key={k} className="tap" aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}</div>

          {tab === "vistos" && (
            <>
              <div className="d-filters" style={{ marginTop: 0 }}>
                <div className="d-seg" style={{ width: 300 }}>{([["todo", tr("Todo")], ["tv", tr("Series")], ["movie", tr("Pelis")]] as const).map(([k, l]) => <button key={k} className="tap" aria-pressed={vt === k} onClick={() => setVt(k)}>{l}</button>)}</div>
                <button className="tap d-link" onClick={() => setBest(b => !b)} style={{ marginLeft: "auto" }}>{best ? tr("Mejor nota") : tr("Más recientes")} ▾</button>
              </div>
              {!shown.length ? <div className="d-empty" style={{ padding: 40 }}><p>{tr("Cuando marques «La he visto» en una ficha, aparecerá aquí.")}</p></div> : (
                <div className="d-grid">{shown.map(w => (
                  <button key={keyOf(w)} className="tap" onClick={() => open({ id: w.id, type: w.type, title: w.title, year: w.year, poster: w.poster })} style={{ textAlign: "left", color: "var(--ink)" }}>
                    <Poster m={w} /><span style={{ display: "block", marginTop: 6 }}><Flames n={w.rating} /></span>
                  </button>
                ))}</div>
              )}
            </>
          )}

          {tab === "gustos" && (
            <div className="d-two">
              <div className="d-box">
                <h3 className="d-h3">{tr("Lo que más ves")}</h3>
                {!genres.length ? <p className="muted" style={{ margin: 0 }}>{tr("Marca lo que ves y aquí saldrán tus géneros.")}</p> : genres.map(g => (
                  <div key={g.n} style={{ display: "flex", alignItems: "center", gap: 12, font: "700 14px var(--sans)" }}>
                    <span style={{ width: 130 }}>{g.n}</span>
                    <span style={{ flex: 1, height: 10, borderRadius: 5, background: "var(--raised)", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: `${(g.pct / genres[0].pct) * 100}%`, background: "var(--flame)" }} /></span>
                    <span className="muted" style={{ width: 40, textAlign: "right" }}>{g.pct} %</span>
                  </div>
                ))}
              </div>
              <div className="d-box">
                <div className="d-box-head"><h3 className="d-h3">{tr("Tus plataformas")}</h3><button className="tap d-link" onClick={() => go("plataformas")}>{tr("Editar")}</button></div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>{myPlatforms.map(id => <div key={id} style={{ display: "grid", justifyItems: "center", gap: 6, width: 72 }}><ProviderBadge p={{ id, name: platformNames[id] ?? "" }} size={52} /><span className="muted" style={{ fontSize: 11.5, textAlign: "center" }}>{platformNames[id]}</span></div>)}</div>
                <button className="tap d-btn ghost" onClick={() => go("compensa")} style={{ justifyContent: "center" }}><span style={{ width: 18, height: 18, display: "grid" }}>{I.euro}</span>{tr("¿Te compensa cada una?")}</button>
              </div>
            </div>
          )}

          {tab === "amigos" && (
            <div className="d-two">
              <div className="d-box">
                <h3 className="d-h3">{tr("Buscar gente")}</h3>
                <div className="d-bigsearch sm"><span style={{ width: 18, height: 18, display: "grid", color: "var(--low)" }}>{I.search}</span><input value={q} onChange={e => setQ(e.target.value)} placeholder={tr("Nombre o correo de tu amigo…")} aria-label={tr("Buscar gente")} /></div>
                {q.trim().length >= 2 && (found === null ? <div className="skel" style={{ height: 100 }} /> : !found.length ? <p className="muted" style={{ margin: 0, lineHeight: 1.5 }}>{q.includes("@") ? tr("No hay ninguna cuenta con ese correo.") : tr("No hay nadie que se llame «{0}». Si ya tiene cuenta, prueba con su correo exacto.", q.trim())}</p> : found.map(p => {

                  return <PersonRow key={p.id} p={p} right={<FollowButton id={p.id} isPrivate={p.is_private} />} />;
                }))}
                <div style={{ display: "flex", gap: 8 }}>
                  <button className="tap d-btn ghost sm" onClick={invite} style={{ flex: 1, justifyContent: "center" }}>{tr("Copiar mi enlace")}</button>
                  <button className="tap d-btn ghost sm" onClick={() => go("match")} style={{ flex: 1, justifyContent: "center" }}>{tr("Tu match")}</button>
                </div>
              </div>
              {groups.length > 0 && (
                <div className="d-box" style={{ gridColumn: "1 / -1" }}>
                  <div className="d-box-head"><h3 className="d-h3">{tr("Tus grupos")}</h3><span className="muted" style={{ fontSize: 12.5 }}>{tr("Para «Esta noche», con un toque")}</span></div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                    {groups.map(g => (
                      <span key={g.id} className="chip" style={{ display: "inline-flex", alignItems: "center", gap: 8, paddingRight: 8 }}>
                        <span style={{ display: "flex" }}>{g.members.slice(0, 3).map((m, i) => { const p = friends?.find(f => f.id === m); return <span key={m} style={{ marginLeft: i ? -8 : 0 }}><Avatar name={p?.name ?? "?"} hue={p?.hue ?? 20} src={p?.avatar} size={22} /></span>; })}</span>
                        {g.name}
                        <button className="tap" onClick={() => delGroup(g)} aria-label={tr("Borrar el grupo {0}", g.name)} title={tr("Borrar el grupo")} style={{ width: 22, height: 22, borderRadius: "50%", display: "grid", placeItems: "center", color: "#ff8a98" }}><span style={{ width: 12, height: 12, display: "grid" }}>{I.close}</span></button>
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <div className="d-box">
                <div className="d-box-head"><h3 className="d-h3">{tr("A quién sigues")}</h3><button className="tap d-link" onClick={() => go("amigos")}>{tr("Lo último de tus amigos")}</button></div>
                {friends === null ? <div className="skel" style={{ height: 120 }} /> : !friends.length ? <p className="muted" style={{ margin: 0 }}>{tr("Aún no sigues a nadie. Búscales a la izquierda.")}</p> : friends.map(p => (
                  <PersonRow key={p.id} p={p} right={<button className="tap" onClick={() => unfollow(p.id)} style={{ minHeight: 32, padding: "0 12px", borderRadius: 999, font: "800 12px var(--sans)", background: "var(--raised)", color: "var(--ink)" }}>{tr("Dejar de seguir")}</button>} />
                ))}
              </div>
            </div>
          )}

          {tab === "ajustes" && (
            <div className="d-two">
              <div className="d-box">
                <h3 className="d-h3">{tr("Privacidad")}</h3>
                <PrivacyPicker />
              </div>
              <div className="d-box">
                <h3 className="d-h3">{tr("Idioma")}</h3>
                <div role="radiogroup" aria-label={tr("Idioma")} style={{ display: "grid", gap: 8 }}>
                  {LANGS.map(l => (
                    <button key={l.code} className="tap" role="radio" aria-checked={l.code === LANG} lang={l.code} onClick={() => l.code !== LANG && setLang(l.code)}
                      style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", borderRadius: 14, textAlign: "left", color: "var(--ink)", background: l.code === LANG ? "var(--raised)" : "transparent", border: l.code === LANG ? "2px solid var(--ink)" : "1px solid var(--line)" }}>
                      <span aria-hidden style={{ width: 36, height: 36, borderRadius: 11, display: "grid", placeItems: "center", background: l.code === LANG ? "var(--flame-deep)" : "var(--raised)", font: "900 12px var(--display)", textTransform: "uppercase" }}>{l.code}</span>
                      <span style={{ flex: 1 }}><b style={{ display: "block", font: "800 14.5px var(--sans)" }}>{l.native}</b><span className="muted" style={{ fontSize: 12.5 }}>«{l.sample}»</span></span>
                      {l.code === LANG && <span aria-hidden style={{ color: "var(--flash)", font: "900 15px var(--sans)" }}>✓</span>}
                    </button>
                  ))}
                </div>
              </div>
              <div className="d-box">
                <h3 className="d-h3">{tr("Avisos")}</h3>
                {push === "on" || push === "off" ? (
                  <>
                    <button className="tap" role="switch" aria-checked={push === "on"} onClick={async () => { if (!cloud) return; const n = push === "on" ? await disablePush(cloud) : await enablePush(cloud); setPush(n); }} style={{ display: "flex", alignItems: "center", gap: 12, color: "var(--ink)", textAlign: "left" }}>
                      <span style={{ flex: 1 }}><b style={{ display: "block", font: "800 14.5px var(--sans)" }}>{tr("Avisos en este ordenador")}</b><span className="muted" style={{ fontSize: 12.5 }}>{tr("Cuando algo de tu radar llegue a tus plataformas")}</span></span><Switch on={push === "on"} />
                    </button>
                    {push === "on" && <button className="tap d-btn ghost sm" onClick={async () => { const t = await accessToken(); if (!t) return; const r = await sendTestPush(t).catch(() => null); notify(r?.sent ? { title: tr("Aviso enviado") } : { title: tr("No se ha podido enviar") }); }}>{tr("Enviar un aviso de prueba")}</button>}
                  </>
                ) : <p className="muted" style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5 }}>{push === "denied" ? tr("Has bloqueado los avisos en este navegador. Actívalos desde el candado de la barra de direcciones.") : push === "unsupported" ? tr("Este navegador no admite avisos.") : tr("Comprobando…")}</p>}
                <p className="muted" style={{ margin: 0, fontSize: 12.5 }}>{tr("Los avisos del móvil se activan desde la app del móvil.")}</p>
              </div>
              <div className="d-box">
                <h3 className="d-h3">{tr("Cuenta")}</h3>
                <div style={{ display: "flex", justifyContent: "space-between", font: "700 14px var(--sans)" }}><span>{tr("Correo")}</span><span className="muted">{user?.email}</span></div>
                <button className="tap d-btn ghost sm" onClick={async () => { if (!user?.email) return; const r = await resetPassword(user.email); notify(r.ok ? { title: tr("Correo enviado"), text: tr("Mira tu correo para cambiar la contraseña.") } : { title: tr("No se ha podido enviar") }); }}>{tr("Cambiar contraseña")}</button>
                <button className="tap d-btn ghost sm" onClick={() => (confirmOut ? resetAll() : setConfirmOut(true))} style={confirmOut ? { color: "#ff8a98" } : undefined}>{confirmOut ? tr("Pulsa otra vez para cerrar sesión") : tr("Cerrar sesión")}</button>
                <button className="tap" onClick={async () => { if (delStep < 2) { setDelStep(delStep + 1); return; } if (!(await deleteAccount())) { notify({ title: tr("No se ha podido borrar la cuenta") }); setDelStep(0); } }} style={{ minHeight: 40, color: "#ff8a98", font: "700 13px var(--sans)", textAlign: "center" }}>
                  {delStep === 0 ? tr("Borrar mi cuenta") : delStep === 1 ? tr("Se borrará todo. ¿Seguro?") : tr("Pulsa otra vez para borrarla para siempre")}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
