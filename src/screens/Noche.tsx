import { tr } from "../i18n";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IMG, discover, providerLink, whereToWatch } from "../api";
import { useHype } from "../store";
import type { MediaType, Provider } from "../types";
import { shuffle } from "../util";
import { Header, I, Poster, ProviderBadge } from "../components/ui";
import { SearchBox, Sheet, useFriends, type Person } from "../components/People";
import { FilterList, FiltersButton, discoverFilters, filterSections, type FilterSection } from "../components/Filters";
import { NO_FILTERS, type Filters } from "../lib/filters";
import { Avatar } from "./Social";

type Item = { id: number; type: MediaType; title: string; year?: string; poster?: string | null; backdrop?: string | null; overview?: string; rating?: number; genres?: number[]; minutes?: number };
type Night = { id: string; owner: string; members: string[]; kind: "any" | MediaType; providers: number[]; items: Item[]; status: "abierta" | "elegida"; chosen: Item | null; created_at: string };
type Vote = { user_id: string; item: string; yes: boolean };
const kOf = (i: { type: string; id: number }) => `${i.type}-${i.id}`;
const MISSING = tr("Falta un paso en la base de datos: pega esta-noche.sql en Supabase.");
const MOON = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>;

/** Tarjeta de entrada (arriba de «¿Qué vemos?») */
export function NocheEntrada() {
  const { go, cloud, user } = useHype();
  if (!cloud || !user) return null;
  return (
    <button className="tap" onClick={() => go("noche-crear")} style={{ display: "flex", alignItems: "center", gap: 14, width: "100%", padding: 16, marginBottom: 14, borderRadius: 22, textAlign: "left", color: "var(--ink)", background: "linear-gradient(135deg, #3b2a6a, #1d1411 80%)", border: "1px solid rgba(160,130,255,.35)" }}>
      <span style={{ width: 46, height: 46, borderRadius: 14, background: "rgba(160,130,255,.25)", color: "#d9ccff", display: "grid", placeItems: "center", flexShrink: 0 }}><span style={{ width: 22, height: 22, display: "grid" }}>{MOON}</span></span>
      <span style={{ flex: 1 }}>
        <span style={{ display: "block", font: "800 16px var(--display)", letterSpacing: "-.02em" }}>{tr("Esta noche, en grupo")}</span>
        <span style={{ display: "block", fontSize: 12.5, color: "var(--mid)", marginTop: 3 }}>{tr("Deslizad a la vez y os decimos en cuál coincidís")}</span>
      </span>
      <span style={{ width: 16, height: 16, display: "grid", color: "var(--low)", transform: "rotate(180deg)" }}>{I.back}</span>
    </button>
  );
}

/** Crea la noche: baraja 20 ideas de las plataformas que tenéis todos */
// Los filtros de la última noche (para «Otra ronda»)
let lastNightF: Filters = NO_FILTERS;
async function createNight(cloud: NonNullable<ReturnType<typeof useHype>["cloud"]>, me: string, members: string[], kind: "any" | MediaType, providers: number[], page = 1, f: Filters = lastNightF) {
  lastNightF = f;
  const types: MediaType[] = kind === "any" ? ["tv", "movie"] : [kind];
  const lists = await Promise.all(types.map(t => {
    const df = discoverFilters(f, t);
    if (df.noMatch) return Promise.resolve([]);
    return discover({ type: t, providers: providers.length ? providers : undefined, page: page + Math.floor(Math.random() * 2), genres: df.genres, yearFrom: df.yearFrom, yearTo: df.yearTo, minRating: df.minRating, maxRuntime: df.maxRuntime });
  }));
  const per = Math.ceil(20 / types.length);
  const items: Item[] = shuffle(lists.flatMap(l => l.slice(0, per))).slice(0, 20).map(m => ({
    id: m.id, type: m.type, title: m.title, year: m.year, poster: m.poster ?? null, backdrop: m.backdrop ?? null, overview: m.overview?.slice(0, 300), rating: m.rating, genres: m.genreIds ?? [], minutes: m.type === "movie" ? 110 : 360,
  }));
  const { data, error } = await cloud.from("nights").insert({ members: [me, ...members.filter(x => x !== me)], kind, providers, items }).select("id").single();
  if (error || !data) return { error };
  await cloud.from("night_members").insert({ night_id: data.id });
  const token = (await cloud.auth.getSession()).data.session?.access_token;
  fetch("/api/night-push", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ night: data.id, event: "invite" }) }).catch(() => {});
  return { id: data.id as string };
}

// ─── 1 · Con quién ──────────────────────────────────────────────────────────

export function NocheCrear() {
  const { cloud, user, platformNames, notify, setNightId, go } = useHype();
  const friends = useFriends();
  const [groups, setGroups] = useState<{ id: string; name: string; members: string[] }[] | null>(null);
  const [sel, setSel] = useState<string[]>(() => { try { const v = JSON.parse(sessionStorage.getItem("hype:noche-sel") || "[]"); sessionStorage.removeItem("hype:noche-sel"); return Array.isArray(v) ? v : []; } catch { return []; } });
  const [f, setF] = useState<Filters>(NO_FILTERS);
  const [anywhere, setAnywhere] = useState(false);
  const [q, setQ] = useState("");
  const [showF, setShowF] = useState(false);
  const [common, setCommon] = useState<number[] | null>(null);
  const [save, setSave] = useState(false);
  const [gname, setGname] = useState("");
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);
  const [editG, setEditG] = useState(false);
  const kind: "any" | MediaType = f.type === "all" ? "any" : f.type;
  const delGroup = async (id: string, name: string) => {
    if (!cloud || !confirm(tr("¿Borrar el grupo «{0}»? La gente sigue siendo tu amiga; solo se borra el grupo.", name))) return;
    setGroups(gs => (gs ?? []).filter(g => g.id !== id));
    const { error } = await cloud.from("friend_groups").delete().eq("id", id);
    notify(error ? { title: tr("No se ha podido borrar") } : { title: tr("Grupo borrado") });
  };

  useEffect(() => {
    if (!cloud) return;
    cloud.from("friend_groups").select("id,name,members").order("created_at").then(({ data, error }) => { if (error) setMissing(true); setGroups((data as any[]) ?? []); });
  }, [cloud]);
  useEffect(() => {
    if (!cloud || !user || !sel.length) { setCommon(null); return; }
    const t = setTimeout(() => cloud.rpc("common_platforms", { people: [user.id, ...sel] }).then(({ data }) => setCommon((data as number[]) ?? [])), 250);
    return () => clearTimeout(t);
  }, [cloud, user, sel]);

  if (!cloud || !user) return <div className="screen"><Header back title={tr("En grupo")} /><div className="pad muted" style={{ padding: 30, textAlign: "center" }}>{tr("Necesitas una cuenta para hacerlo en grupo.")}</div></div>;
  const P = new Map((friends ?? []).map(fr => [fr.id, fr]));
  const toggle = (id: string) => setSel(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));
  const providers = anywhere ? [] : common ?? [];
  const start = async () => {
    if (!sel.length || busy) return;
    setBusy(true);
    if (save && gname.trim()) await cloud.from("friend_groups").insert({ name: gname.trim().slice(0, 30), members: sel });
    const r = await createNight(cloud, user.id, sel, kind, providers, 1, f);
    setBusy(false);
    if (!r.id) { notify({ title: tr("No se ha podido crear"), text: MISSING }); return; }
    setNightId(r.id); go("noche");
  };
  const names = sel.map(id => P.get(id)?.name ?? "alguien");
  const norm = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const shown = (friends ?? []).filter(fr => !q.trim() || norm(fr.name).includes(norm(q.trim())));

  const where: FilterSection = {
    key: "donde", title: tr("Dónde verlo"), active: anywhere, value: anywhere ? tr("Donde sea") : tr("Las que tenéis todos"),
    body: (
      <div role="radiogroup" aria-label={tr("Dónde verlo")} style={{ paddingBottom: 8 }}>
        {([[false, tr("Las que tenéis todos")], [true, tr("Donde sea")]] as const).map(([v, l]) => (
          <button key={l} className="tap" role="radio" aria-checked={anywhere === v} onClick={() => setAnywhere(v)}
            style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", minHeight: 46, color: "var(--ink)", font: `${anywhere === v ? 800 : 600} 14.5px var(--sans)`, textAlign: "left" }}>
            {l}<span aria-hidden style={{ width: 22, height: 22, borderRadius: "50%", display: "grid", placeItems: "center", border: anywhere === v ? 0 : "2px solid rgba(255,243,236,.22)", background: anywhere === v ? "var(--flash)" : "transparent", color: "var(--on-flash)", font: "900 12px var(--sans)" }}>{anywhere === v ? "✓" : ""}</span>
          </button>
        ))}
        {!anywhere && <p className="muted" style={{ fontSize: 12.5, margin: "6px 0 4px" }}>
          {!sel.length ? tr("Elige con quién y miramos qué plataformas tenéis en común.") : common === null ? tr("Mirando cuáles tenéis…") : common.length ? tr("En común: {0}.", common.map(id => platformNames[id] ?? "").filter(Boolean).join(", ")) : tr("No tenéis ninguna en común: buscaremos en todas.")}
        </p>}
      </div>
    ),
  };
  const secs = filterSections(f, setF, { typeLabels: [tr("Series y pelis"), tr("Solo series"), tr("Solo pelis")] });
  const allSecs = [secs[0], where, ...secs.slice(1)];
  const activeChips = allSecs.filter(x => x.active);
  const nF = activeChips.length;

  return (
    <div className="screen">
      <Header back title={tr("En grupo")} />
      <div className="pad" style={{ flexShrink: 0, display: "flex", gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}><SearchBox value={q} onChange={setQ} placeholder={tr("Busca a tus amigos")} /></div>
        <FiltersButton n={nF} onClick={() => setShowF(true)} />
      </div>
      {nF > 0 && (
        <div className="hrow chips-row" style={{ gap: 6, flexShrink: 0, paddingTop: 10 }}>
          {activeChips.map(c => (
            <button key={c.key} className="tap chip" onClick={() => setShowF(true)} style={{ display: "inline-flex", alignItems: "center", gap: 6, flexShrink: 0, padding: "7px 12px", fontSize: 12.5 }}>{c.value}</button>
          ))}
          <button className="tap" onClick={() => { setF(NO_FILTERS); setAnywhere(false); }} style={{ flexShrink: 0, padding: "7px 10px", font: "800 12.5px var(--sans)", color: "var(--fire-2)" }}>{tr("Quitar")}</button>
        </div>
      )}
      <div className="scroll pad" style={{ paddingTop: 16, paddingBottom: 14 }}>
        {missing && <p className="muted" style={{ fontSize: 13.5, margin: "0 0 14px" }}>{MISSING}</p>}
        {!!groups?.length && !q.trim() && (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
              <span className="label">{tr("Tus grupos")}</span>
              <button className="tap" onClick={() => setEditG(v => !v)} style={{ minHeight: 32, font: "800 12.5px var(--sans)", color: "var(--fire-2)" }}>{editG ? tr("Listo") : tr("Editar")}</button>
            </div>
            <div className="hrow chips-row" style={{ gap: 8, margin: "0 -20px 18px" }}>
              {groups.map(g => {
                const on = g.members.length === sel.length && g.members.every(m => sel.includes(m));
                return (
                  <button key={g.id} className={`tap chip${on && !editG ? " on" : ""}`} aria-pressed={on} onClick={() => (editG ? delGroup(g.id, g.name) : setSel(on ? [] : g.members))} aria-label={editG ? tr("Borrar el grupo {0}", g.name) : g.name}
                    style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 8, paddingLeft: 8, ...(editG ? { borderColor: "#ff5a6e", color: "#ff8a98" } : {}) }}>
                    <span style={{ display: "flex" }}>{g.members.slice(0, 3).map((m, i) => <span key={m} style={{ marginLeft: i ? -8 : 0 }}><Avatar name={P.get(m)?.name ?? "?"} hue={P.get(m)?.hue ?? 20} src={P.get(m)?.avatar} size={22} /></span>)}</span>
                    {g.name}
                    {editG && <span aria-hidden style={{ width: 12, height: 12, display: "grid" }}>{I.close}</span>}
                  </button>
                );
              })}
            </div>
          </>
        )}
        <div className="label" style={{ marginBottom: 2 }}>{tr("Tus amigos")}</div>
        {friends === null ? <div className="skel" style={{ height: 160 }} /> : !friends.length ? (
          <div className="muted" style={{ fontSize: 14, lineHeight: 1.5, padding: "10px 0" }}>{tr("Aún no sigues a nadie.")} <button className="tap" onClick={() => go("amigos")} style={{ color: "var(--fire-2)", font: "800 14px var(--sans)" }}>{tr("Busca a tus amigos")}</button></div>
        ) : !shown.length ? (
          <div className="muted" style={{ fontSize: 14, lineHeight: 1.5, padding: "10px 0" }}>{tr("No sigues a nadie que se llame «")}{q.trim()}». <button className="tap" onClick={() => go("amigos")} style={{ color: "var(--fire-2)", font: "800 14px var(--sans)" }}>{tr("Búscale en Amigos")}</button></div>
        ) : shown.map((fr: Person) => {
          const on = sel.includes(fr.id);
          return (
            <button key={fr.id} className="tap" onClick={() => toggle(fr.id)} aria-pressed={on} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 58, borderBottom: "1px solid var(--line)", color: "var(--ink)", textAlign: "left" }}>
              <Avatar name={fr.name} hue={fr.hue} src={fr.avatar} size={40} />
              <span style={{ flex: 1, font: "800 15px var(--sans)" }}>{fr.name}</span>
              <span aria-hidden style={{ width: 26, height: 26, borderRadius: "50%", display: "grid", placeItems: "center", background: on ? "var(--flash)" : "transparent", border: on ? 0 : "2px solid var(--line)", color: "var(--on-flash)", font: "900 13px var(--sans)" }}>{on ? "✓" : ""}</span>
            </button>
          );
        })}

        {sel.length > 0 && (
          <div style={{ display: "grid", gap: 10, marginTop: 16, padding: "14px 16px", borderRadius: 18, background: "var(--card)", border: "1px solid var(--line)" }}>
            <button className="tap" role="switch" aria-checked={save} onClick={() => setSave(v => !v)} style={{ display: "flex", alignItems: "center", gap: 12, color: "var(--ink)", textAlign: "left" }}>
              <span style={{ flex: 1 }}><span style={{ display: "block", font: "800 14px var(--sans)" }}>{tr("Guardar como grupo")}</span><span className="muted" style={{ display: "block", fontSize: 12, marginTop: 2 }}>{tr("Para la próxima, con un toque")}</span></span>
              <span style={{ width: 44, height: 26, borderRadius: 13, padding: 3, boxSizing: "border-box", background: save ? "var(--flame-deep)" : "var(--raised)", transition: "background .2s" }}><span style={{ display: "block", width: 20, height: 20, borderRadius: 10, background: "#fff", transform: `translateX(${save ? 18 : 0}px)`, transition: "transform .2s" }} /></span>
            </button>
            {save && <input value={gname} onChange={e => setGname(e.target.value)} maxLength={30} placeholder={tr("Ej.: Familia, Con Jon…")} aria-label={tr("Nombre del grupo")} style={{ padding: "11px 13px", borderRadius: 12, background: "var(--bg)", border: "1px solid var(--line)", color: "var(--ink)", fontSize: 16, outline: "none" }} />}
          </div>
        )}
      </div>
      <div style={{ padding: "10px 20px 14px", flexShrink: 0 }}>
        {sel.length ? (
          <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 8px 8px 14px", borderRadius: 999, background: "var(--card)", border: "1px solid var(--line)" }}>
            <span style={{ display: "flex", flexShrink: 0 }}>{sel.slice(0, 3).map((id, i) => <span key={id} style={{ marginLeft: i ? -8 : 0, borderRadius: "50%", boxShadow: "0 0 0 2px var(--card)" }}><Avatar name={P.get(id)?.name ?? "?"} hue={P.get(id)?.hue ?? 20} src={P.get(id)?.avatar} size={30} /></span>)}</span>
            <span style={{ flex: 1, minWidth: 0, font: "800 13.5px var(--sans)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{names.length > 2 ? tr("{0} y {1} más", names[0], names.length - 1) : names.join(tr(" y "))}</span>
            <button className="tap btn primary" onClick={start} disabled={busy} style={{ width: "auto", minHeight: 46, padding: "0 22px", borderRadius: 999, flexShrink: 0 }}>{busy ? tr("Preparando…") : tr("Empezar")}</button>
          </div>
        ) : (
          <button className="tap btn primary" disabled style={{ minHeight: 56, opacity: 0.5 }}>{tr("Elige con quién")}</button>
        )}
      </div>
      {showF && (
        <Sheet title={tr("Filtros")} onClose={() => setShowF(false)} footer={
          <div style={{ display: "flex", gap: 10 }}>
            <button className="tap btn ghost" onClick={() => { setF(NO_FILTERS); setAnywhere(false); }} style={{ flex: 1 }}>{tr("Borrar todo")}</button>
            <button className="tap btn primary" onClick={() => setShowF(false)} style={{ flex: 1.4 }}>{tr("Listo")}</button>
          </div>}>
          <FilterList sections={allSecs} />
        </Sheet>
      )}
    </div>
  );
}

// ─── 2-4 · La sala, deslizar y la elegida ───────────────────────────────────

export function Noche() {
  const { cloud, user, nightId, setNightId, notify, open, myPlatforms, seenLocal, tab, back } = useHype();
  const [night, setNight] = useState<Night | null>(null);
  const [failed, setFailed] = useState(false);
  const [joined, setJoined] = useState<string[]>([]);
  const [votes, setVotes] = useState<Vote[]>([]);
  const [P, setP] = useState<Map<string, Person>>(new Map());
  const [started, setStarted] = useState(false);
  const [fly, setFly] = useState<0 | 1 | -1>(0);
  const [drag, setDrag] = useState(0);
  const startX = useRef<number | null>(null);
  const [where, setWhere] = useState<Provider | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!cloud || !nightId) return;
    const [{ data: n, error }, { data: j }, { data: v }] = await Promise.all([
      cloud.from("nights").select("*").eq("id", nightId).maybeSingle(),
      cloud.from("night_members").select("user_id").eq("night_id", nightId),
      cloud.from("night_votes").select("user_id,item,yes").eq("night_id", nightId),
    ]);
    if (error || !n) { setFailed(true); return; }
    setNight(n as Night); setJoined((j ?? []).map((x: any) => x.user_id)); setVotes((v as Vote[]) ?? []);
  }, [cloud, nightId]);

  useEffect(() => {
    if (!cloud || !nightId || !user) return;
    cloud.from("night_members").insert({ night_id: nightId }).then(() => load());
    const t = setInterval(load, 2500);
    return () => clearInterval(t);
  }, [cloud, nightId, user, load]);
  useEffect(() => {
    if (!cloud || !night) return;
    cloud.from("public_profiles").select("*").in("id", night.members).then(({ data }) => setP(new Map((data ?? []).map((p: any) => [p.id, p]))));
  }, [cloud, night?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // La elegida: apuntada como vista también en este móvil, y dónde verla
  useEffect(() => {
    if (!night?.chosen) return;
    seenLocal(night.chosen);
    whereToWatch(night.chosen.type, night.chosen.id).then(w => setWhere(w.stream.find(p => night.providers.includes(p.id)) ?? w.stream.find(p => myPlatforms.includes(p.id)) ?? w.stream[0] ?? null)).catch(() => {});
  }, [night?.chosen?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const myVotes = useMemo(() => new Set(votes.filter(v => v.user_id === user?.id).map(v => v.item)), [votes, user]);
  if (!cloud || !user) return null;
  if (failed) return <div className="screen"><Header back title={tr("Esta noche")} /><div className="pad muted" style={{ padding: 30, textAlign: "center" }}>{tr("No hemos encontrado esta sala.")} {MISSING}</div></div>;
  if (!night) return <div className="screen"><Header back title={tr("Esta noche")} /><div className="pad"><div className="skel" style={{ height: 300 }} /></div></div>;

  const person = (id: string) => (id === user.id ? { id, name: tr("Tú"), hue: P.get(id)?.hue ?? 20, avatar: P.get(id)?.avatar } : P.get(id) ?? { id, name: "…", hue: 20 });
  const total = night.items.length;
  const countOf = (id: string) => votes.filter(v => v.user_id === id).length;
  const pending = night.items.filter(i => !myVotes.has(kOf(i)));
  const card = pending[0];
  const pushMatch = async () => {
    const token = (await cloud.auth.getSession()).data.session?.access_token;
    fetch("/api/night-push", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ night: night.id, event: "match" }) }).catch(() => {});
  };
  const vote = (yes: boolean) => {
    if (!card || fly) return;
    const k = kOf(card);
    setFly(yes ? 1 : -1);
    setVotes(v => [...v, { user_id: user.id, item: k, yes }]);
    cloud.rpc("night_vote", { n: night.id, k, yes }).then(({ data, error }) => {
      if (error) { notify({ title: tr("No se ha podido votar"), text: tr("Revisa la conexión.") }); return; }
      if (data) { setNight(n => (n ? { ...n, status: "elegida", chosen: data as Item } : n)); pushMatch(); }
    });
    setTimeout(() => { setFly(0); setDrag(0); }, 320);
  };
  const pick = async (k: string) => {
    setBusy(true);
    const { data } = await cloud.rpc("night_pick", { n: night.id, k });
    setBusy(false);
    if (data) { setNight(n => (n ? { ...n, status: "elegida", chosen: data as Item } : n)); pushMatch(); }
  };
  const again = async () => {
    setBusy(true);
    const r = await createNight(cloud, user.id, night.members.filter(m => m !== user.id), night.kind, night.providers, 3);
    setBusy(false);
    if (r.id) { setNightId(r.id); setStarted(true); setNight(null); }
  };
  const faces = (ids: string[], size: number, ring = false) => (
    <span style={{ display: "flex" }}>{ids.map((id, i) => { const p = person(id); return <span key={id} style={{ marginLeft: i ? -size / 4 : 0, borderRadius: "50%", boxShadow: ring ? "0 0 0 3px var(--bg), 0 0 0 5px var(--flash)" : "0 0 0 3px var(--bg)" }}><Avatar name={P.get(p.id)?.name ?? p.name} hue={p.hue} src={p.avatar} size={size} /></span>; })}</span>
  );

  // ─── ¡Elegida! ────────────────────────────────────────────────────────────
  if (night.status === "elegida" && night.chosen) {
    const c = night.chosen;
    const allYes = night.members.every(m => votes.some(v => v.user_id === m && v.item === kOf(c) && v.yes));
    const href = where ? providerLink(where, c.title) : undefined;
    return (
      <div className="screen" style={{ background: "radial-gradient(120% 70% at 50% 25%, rgba(255,90,31,.45), var(--bg) 70%)" }}>
        <div className="scroll pad" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16, paddingTop: 40, paddingBottom: 20, textAlign: "center" }}>
          <div className="wr-in" style={{ font: "800 13px var(--sans)", letterSpacing: ".16em", textTransform: "uppercase", color: "var(--flash)" }}>{allYes ? (night.members.length === 2 ? tr("A los dos os apetece") : tr("A los {0} os apetece", night.members.length)) : tr("Habéis elegido")}</div>
          <div className="wr-pop" style={{ font: "900 40px var(--display)", letterSpacing: "-.06em" }}>{allYes ? tr("¡Coincidencia!") : tr("¡Esta noche toca!")}</div>
          <div className="wr-pop" style={{ width: 190, borderRadius: 18, boxShadow: "0 30px 60px rgba(255,90,31,.35)", animationDelay: ".15s" }}><Poster m={c} width={190} /></div>
          <div style={{ font: "900 22px var(--display)", letterSpacing: "-.04em" }}>{c.title}</div>
          {faces(night.members, 44, true)}
          {href ? (
            <a href={href} target="_blank" rel="noopener noreferrer" className="tap" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, width: "100%", minHeight: 56, borderRadius: 18, background: "var(--ink)", color: "var(--bg)", textDecoration: "none", font: "800 16px var(--sans)" }}>
              {where && <ProviderBadge p={where} size={28} />}{tr("Ver en")} {where?.name} ↗
            </a>
          ) : <button className="tap btn primary" onClick={() => open(c)}>{tr("Ver la ficha")}</button>}
          <div style={{ display: "flex", gap: 10, alignItems: "center", padding: "12px 14px", borderRadius: 16, background: "var(--card)", border: "1px solid var(--line)", textAlign: "left", fontSize: 13, lineHeight: 1.4 }}>
            <span style={{ width: 26, height: 26, borderRadius: "50%", background: "var(--flash)", color: "var(--on-flash)", display: "grid", placeItems: "center", flexShrink: 0, font: "900 13px var(--sans)" }}>✓</span>
            <span>{tr("La hemos apuntado en")} <b>{tr("«Lo que has visto»")}</b> {tr("de todos. Mañana os preguntamos qué os pareció.")}</span>
          </div>
          <button className="tap btn ghost" onClick={() => { setNightId(null); tab("quevemos"); }}>{tr("Cerrar")}</button>
        </div>
      </div>
    );
  }

  // ─── La sala ──────────────────────────────────────────────────────────────
  if (!started && myVotes.size === 0) {
    const waiting = night.members.filter(m => !joined.includes(m));
    return (
      <div className="screen">
        <Header back title={tr("Esta noche")} />
        <div className="scroll pad" style={{ paddingBottom: 14 }}>
          <div style={{ display: "grid", justifyItems: "center", textAlign: "center", padding: "10px 0 16px" }}>
            {faces(night.members, 64)}
            <div style={{ font: "800 20px var(--display)", letterSpacing: "-.03em", marginTop: 14 }}>{waiting.length ? tr("Esperando a {0}…", waiting.map(w => person(w).name).join(tr(" y "))) : tr("¡Estáis todos!")}</div>
            <div className="muted" style={{ fontSize: 13, marginTop: 6, lineHeight: 1.45 }}>{waiting.length ? tr("Les hemos mandado un aviso al móvil. Podéis empezar ya: se unen cuando entren.") : tr("Cada uno desliza en su móvil. Cuando a todos os guste la misma, ¡coincidencia!")}</div>
          </div>
          {night.members.map(m => {
            const p = person(m), ok = joined.includes(m);
            return (
              <div key={m} style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 58, borderBottom: "1px solid var(--line)" }}>
                <Avatar name={P.get(p.id)?.name ?? p.name} hue={p.hue} src={p.avatar} size={40} />
                <span style={{ flex: 1, font: "800 14.5px var(--sans)" }}>{p.name}</span>
                <span style={{ padding: "5px 10px", borderRadius: 999, font: "800 11.5px var(--sans)", background: ok ? "var(--flash)" : "var(--raised)", color: ok ? "var(--on-flash)" : "var(--mid)" }}>{ok ? (countOf(m) ? `${countOf(m)}/${total}` : tr("Lista")) : tr("Sin abrir")}</span>
              </div>
            );
          })}
          {night.owner === user.id && waiting.length > 0 && (
            <button className="tap btn ghost" style={{ marginTop: 16 }} onClick={async () => {
              const token = (await cloud.auth.getSession()).data.session?.access_token;
              fetch("/api/night-push", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ night: night.id, event: "invite" }) }).catch(() => {});
              notify({ title: tr("Aviso reenviado") });
            }}>{tr("Reenviar el aviso")}</button>
          )}
        </div>
        <div style={{ padding: "10px 20px 14px", flexShrink: 0 }}><button className="tap btn primary" onClick={() => setStarted(true)} style={{ minHeight: 56 }}>{tr("Empezar a deslizar")}</button></div>
      </div>
    );
  }

  const top = (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 20px 12px", flexShrink: 0 }}>
      <button className="tap icon-btn" onClick={back} aria-label={tr("Salir")} style={{ border: 0, background: "var(--card)" }}>{I.back}</button>
      <div style={{ display: "flex", gap: 14 }}>
        {night.members.map(m => { const p = person(m); return (
          <div key={m} style={{ display: "grid", justifyItems: "center", gap: 4 }}>
            <Avatar name={P.get(p.id)?.name ?? p.name} hue={p.hue} src={p.avatar} size={34} />
            <span style={{ font: "800 10.5px var(--sans)", color: "var(--low)" }}>{countOf(m)}/{total}</span>
          </div>
        ); })}
      </div>
      <span style={{ width: 40 }} />
    </div>
  );

  // ─── Sin cartas: las más votadas ──────────────────────────────────────────
  if (!card) {
    const rank = night.items.map(i => ({ i, yes: votes.filter(v => v.item === kOf(i) && v.yes && night.members.includes(v.user_id)).map(v => v.user_id) }))
      .filter(x => x.yes.length).sort((a, b) => b.yes.length - a.yes.length).slice(0, 5);
    const still = night.members.filter(m => countOf(m) < total);
    return (
      <div className="screen">
        {top}
        <div className="scroll pad" style={{ paddingBottom: 14 }}>
          <div style={{ font: "800 22px/1.15 var(--display)", letterSpacing: "-.04em" }}>{still.length ? tr("Has terminado") : tr("No habéis coincidido en ninguna")}</div>
          <p className="muted" style={{ fontSize: 13.5, margin: "8px 0 12px", lineHeight: 1.45 }}>
            {still.length ? tr("Faltan {0}. Si coincidís, os avisamos. Mientras, estas son las que más gustan:", still.map(s => person(s).name).join(tr(" y "))) : tr("Estas son las que más gustaron. Tocad una y a por ella.")}
          </p>
          {!rank.length ? <div className="muted" style={{ fontSize: 14, padding: "10px 0" }}>{tr("Todavía nadie ha dicho que sí a ninguna.")}</div> : rank.map((x, n) => (
            <div key={kOf(x.i)} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
              <span style={{ width: 20, font: "900 18px var(--display)", color: "var(--flash)" }}>{n + 1}</span>
              <span style={{ width: 44, flexShrink: 0 }}><Poster m={x.i} width={44} onClick={() => open(x.i)} /></span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", font: "800 14.5px var(--sans)" }}>{x.i.title}</span>
                <span style={{ display: "flex", gap: 4, marginTop: 6 }}>{faces(x.yes, 20)}</span>
              </span>
              <button className="tap" disabled={busy} onClick={() => pick(kOf(x.i))} style={{ minHeight: 36, padding: "0 12px", borderRadius: 999, background: n === 0 ? "var(--flame-deep)" : "var(--raised)", color: "#fff", font: "800 12px var(--sans)" }}>{tr("Vemos esta")}</button>
            </div>
          ))}
          <button className="tap btn ghost" style={{ marginTop: 16 }} onClick={again} disabled={busy}>{busy ? tr("Preparando…") : tr("Otra ronda con más ideas")}</button>
        </div>
      </div>
    );
  }

  // ─── Deslizando ───────────────────────────────────────────────────────────
  const end = () => {
    if (startX.current === null) return;
    startX.current = null;
    if (drag > 90) vote(true); else if (drag < -90) vote(false); else { if (Math.abs(drag) < 6) open(card); setDrag(0); }
  };
  return (
    <div className="screen">
      {top}
      <div style={{ flex: 1, minHeight: 0, position: "relative", margin: "0 20px" }}>
        <div aria-hidden style={{ position: "absolute", inset: "22px 22px 4px", borderRadius: 26, background: "#2a1c17", transform: "rotate(4deg)" }} />
        <div aria-hidden style={{ position: "absolute", inset: "10px 12px 8px", borderRadius: 26, background: "#241713", transform: "rotate(-3deg)" }} />
        <div key={kOf(card)} className="card-in"
          onPointerDown={e => { startX.current = e.clientX; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); }}
          onPointerMove={e => { if (startX.current !== null) setDrag(e.clientX - startX.current); }}
          onPointerUp={end} onPointerCancel={() => { startX.current = null; setDrag(0); }}
          style={{ position: "absolute", inset: "0 0 12px", borderRadius: 26, overflow: "hidden", background: "#1d1411", boxShadow: "0 24px 50px rgba(0,0,0,.5)", touchAction: "pan-y",
            transform: fly ? `translateX(${fly * 520}px) rotate(${fly * 28}deg)` : `translateX(${drag}px) rotate(${drag / 22}deg)`, opacity: fly ? 0 : 1,
            transition: fly ? "transform .32s cubic-bezier(.4,0,1,1), opacity .32s" : startX.current === null ? "transform .25s" : "none" }}>
          {(card.poster || card.backdrop) && <img src={IMG(card.poster ?? card.backdrop, "w780") ?? undefined} alt="" draggable={false} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(18,12,10,.1) 30%, rgba(18,12,10,.92) 78%)" }} />
          {(drag > 30 || fly === 1) && <span style={{ position: "absolute", top: 24, left: 20, padding: "6px 12px", borderRadius: 10, border: "3px solid var(--fire)", color: "var(--fire)", font: "900 18px var(--display)", transform: "rotate(-12deg)" }}>{tr("SÍ")}</span>}
          {(drag < -30 || fly === -1) && <span style={{ position: "absolute", top: 24, right: 20, padding: "6px 12px", borderRadius: 10, border: "3px solid #fff3ec", color: "#fff3ec", font: "900 18px var(--display)", transform: "rotate(12deg)" }}>{tr("NO")}</span>}
          <div style={{ position: "absolute", left: 20, right: 20, bottom: 20 }}>
            <div style={{ font: "900 28px/1.05 var(--display)", letterSpacing: "-.05em" }}>{card.title}</div>
            <div style={{ fontSize: 13, color: "rgba(255,243,236,.8)", marginTop: 6 }}>{card.type === "movie" ? tr("Peli") : tr("Serie")}{card.year ? ` · ${card.year}` : ""}{card.rating ? ` · ★ ${card.rating.toFixed(1)}` : ""}</div>
            {card.overview && <p style={{ margin: "10px 0 0", fontSize: 13.5, lineHeight: 1.45, color: "rgba(255,243,236,.85)", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{card.overview}</p>}
          </div>
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 22, padding: "12px 0 16px", flexShrink: 0 }}>
        <button className="tap" onClick={() => vote(false)} aria-label={tr("No")} style={{ width: 62, height: 62, borderRadius: "50%", border: "1px solid var(--line)", background: "var(--card)", display: "grid", placeItems: "center" }}><span style={{ width: 22, height: 22, display: "grid" }}>{I.close}</span></button>
        <button className="tap" onClick={() => vote(true)} aria-label={tr("Sí")} style={{ width: 70, height: 70, borderRadius: "50%", background: "var(--flame)", display: "grid", placeItems: "center", color: "#fff", boxShadow: "0 10px 26px rgba(255,90,31,.4)" }}><span style={{ width: 28, height: 28, display: "grid" }}>{I.flame}</span></button>
      </div>
    </div>
  );
}
