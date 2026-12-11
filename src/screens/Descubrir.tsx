import { tr, fmtDate } from "../i18n";
// Descubrir más: «Porque te gustó…», parecidas, gente (actores y directores) y «Recuérdamelo»
import { useEffect, useMemo, useState } from "react";
import { IMG, person, recommendations, searchPeople, type PersonDetail, type PersonHit } from "../api";
import { keyOf, useHype } from "../store";
import type { Detail, Media } from "../types";
import { Header, I, MediaCard, Section, SkelRow } from "../components/ui";
import { today } from "../lib/agenda";
import { usePeopleSearch } from "../components/People";
import { Avatar } from "./Social";

/** Lo que más te ha gustado últimamente → sus recomendaciones */
export function useBecause(max = 2) {
  const { watched } = useHype();
  const seeds = useMemo(() => Object.values(watched).filter(w => (w.rating ?? 0) >= 4).sort((a, b) => b.at - a.at).slice(0, max), [watched, max]);
  const [rows, setRows] = useState<{ seed: { id: number; type: Media["type"]; title: string }; items: Media[] }[]>([]);
  const seedKey = seeds.map(keyOf).join();
  useEffect(() => {
    if (!seeds.length) { setRows([]); return; }
    Promise.all(seeds.map(s => recommendations(s.type, s.id).then(items => ({ seed: { id: s.id, type: s.type, title: s.title }, items: items.filter(m => !watched[keyOf(m)]).slice(0, 16) })).catch(() => null)))
      .then(r => setRows(r.filter((x): x is NonNullable<typeof x> => !!x && x.items.length > 0)));
  }, [seedKey]); // eslint-disable-line react-hooks/exhaustive-deps
  return rows;
}

/** Inicio (móvil): filas «Porque te gustó…» */
export function BecauseRows() {
  const rows = useBecause();
  return <>{rows.map(r => (
    <Section key={keyOf(r.seed)} title={tr("Porque te gustó «{0}»", r.seed.title)}>
      <div className="hrow">{r.items.map(m => <MediaCard key={keyOf(m)} m={m} width={118} />)}</div>
    </Section>
  ))}</>;
}

/** Ficha: «Si te gusta, prueba…» */
export function Parecidas({ m }: { m: { id: number; type: Media["type"] } }) {
  const [items, setItems] = useState<Media[] | null>(null);
  useEffect(() => { setItems(null); recommendations(m.type, m.id).then(r => setItems(r.slice(0, 14))).catch(() => setItems([])); }, [m.id, m.type]);
  if (items && !items.length) return null;
  return (
    <section style={{ margin: "26px -20px 0" }}>
      <h2 className="h2 pad" style={{ marginBottom: 10 }}>{tr("Si te gusta, prueba")}</h2>
      {items ? <div className="hrow">{items.map(x => <MediaCard key={keyOf(x)} m={x} width={104} />)}</div> : <SkelRow />}
    </section>
  );
}

/** Cuándo sale lo siguiente (para «Recuérdamelo») */
export function nextDate(d: Detail | null): { date: string; label: string } | null {
  if (!d) return null;
  const t = today();
  if (d.type === "movie" && d.release && d.release > t) return { date: d.release, label: tr("Estreno") };
  if (d.type === "tv" && d.nextEpisode?.air && d.nextEpisode.air >= t) return { date: d.nextEpisode.air, label: d.nextEpisode.e === 1 ? tr("Temporada {0}", d.nextEpisode.s) : `T${d.nextEpisode.s} · E${d.nextEpisode.e}` };
  return null;
}
const fmt = (iso: string) => fmtDate(new Date(iso + "T12:00:00"), { weekday: "long", day: "numeric", month: "long" });

/** Ficha: botón «Recuérdamelo» cuando aún no ha salido */
export function RemindButton({ d }: { d: Detail | null }) {
  const { hasReminder, toggleReminder, notify } = useHype();
  const n = nextDate(d);
  if (!d || !n) return null;
  const on = hasReminder(d, n.date);
  return (
    <button className="tap" onClick={async () => {
      const now = await toggleReminder({ id: d.id, type: d.type, title: d.title, poster: d.poster, date: n.date, label: n.label });
      notify(now ? { title: tr("Te lo recordamos"), text: tr("El {0} te llega un aviso al móvil.", fmt(n.date)) } : { title: tr("Recordatorio quitado") });
    }} aria-pressed={on}
      style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", marginTop: 12, padding: "12px 14px", borderRadius: 16, textAlign: "left", color: "var(--ink)",
        background: on ? "rgba(255,210,63,.12)" : "var(--card)", border: `1px solid ${on ? "rgba(255,210,63,.45)" : "var(--line)"}` }}>
      <span style={{ width: 36, height: 36, borderRadius: 12, flexShrink: 0, display: "grid", placeItems: "center", background: on ? "var(--flash)" : "var(--raised)", color: on ? "var(--on-flash)" : "var(--fire-2)" }}><span style={{ width: 18, height: 18, display: "grid" }}>{I.bell}</span></span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", font: "800 14px var(--sans)" }}>{on ? tr("Te lo recordaremos") : tr("Recuérdamelo")}</span>
        <span className="muted" style={{ display: "block", fontSize: 12.5, marginTop: 2, textTransform: "none" }}>{n.label} · {fmt(n.date)}</span>
      </span>
      <span style={{ font: "800 12px var(--sans)", color: on ? "var(--flash)" : "var(--fire-2)" }}>{on ? tr("Quitar") : tr("Avisarme")}</span>
    </button>
  );
}

/** Buscar: gente que coincide con lo que escribes */
export function PeopleRow({ query }: { query: string }) {
  const { setPersonId, go } = useHype();
  const [people, setPeople] = useState<PersonHit[]>([]);
  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) { setPeople([]); return; }
    const t = setTimeout(() => searchPeople(q).then(setPeople).catch(() => setPeople([])), 350);
    return () => clearTimeout(t);
  }, [query]);
  if (!people.length) return null;
  return (
    <section style={{ marginBottom: 18 }}>
      <div className="label pad" style={{ marginBottom: 10 }}>{tr("Actores y directores")}</div>
      <div className="hrow" style={{ gap: 14 }}>
        {people.map(p => (
          <button key={p.id} className="tap" onClick={() => { setPersonId(p.id); go("persona"); }} style={{ width: 84, flexShrink: 0, display: "grid", justifyItems: "center", gap: 6, textAlign: "center", color: "var(--ink)" }}>
            <Face src={p.photo} name={p.name} size={72} />
            <span style={{ font: "800 12px/1.2 var(--sans)" }}>{p.name}</span>
            <span className="muted" style={{ fontSize: 10.5 }}>{p.dept === "Directing" ? tr("Dirección") : p.dept === "Writing" ? tr("Guion") : tr("Reparto")}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function Face({ src, name, size }: { src: string | null; name: string; size: number }) {
  return src
    ? <img src={IMG(src, "w185") ?? undefined} alt="" style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover", background: "var(--raised)" }} />
    : <span style={{ width: size, height: size, borderRadius: "50%", display: "grid", placeItems: "center", background: "var(--raised)", font: `800 ${size * 0.38}px var(--display)` }}>{name[0]}</span>;
}

/** Ficha de una persona: quién es y en qué ha salido */
export function Persona() {
  const { personId } = useHype();
  const [p, setP] = useState<PersonDetail | null>(null);
  const [tab, setTab] = useState<"acting" | "directing">("acting");
  const [more, setMore] = useState(false);
  useEffect(() => { setP(null); if (personId) person(personId).then(x => { setP(x); setTab(x.acting.length || !x.directing.length ? "acting" : "directing"); }).catch(() => {}); }, [personId]);
  const age = p?.birthday ? Math.floor((Date.now() - Date.parse(p.birthday)) / (365.25 * 864e5)) : null;
  const list = p ? (tab === "acting" ? p.acting : p.directing) : [];
  return (
    <div className="screen">
      <Header back title="" />
      <div className="scroll" style={{ paddingBottom: 20 }}>
        {!p ? <div className="pad"><div className="skel" style={{ height: 260 }} /></div> : (
          <>
            <div className="pad" style={{ display: "flex", gap: 16, alignItems: "center" }}>
              <Face src={p.photo} name={p.name} size={104} />
              <div style={{ minWidth: 0 }}>
                <h1 className="h1" style={{ fontSize: 26 }}>{p.name}</h1>
                <div className="muted" style={{ fontSize: 13, marginTop: 6, lineHeight: 1.4 }}>
                  {p.dept === "Directing" ? tr("Dirección") : p.dept === "Writing" ? tr("Guion") : tr("Reparto")}{age ? tr(" · {0} años", age) : ""}{p.place ? ` · ${p.place}` : ""}
                </div>
              </div>
            </div>
            {p.bio && (
              <div className="pad" style={{ marginTop: 14 }}>
                <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.55, color: "var(--mid)", ...(more ? {} : { display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" }) }}>{p.bio}</p>
                {p.bio.length > 280 && <button className="tap" onClick={() => setMore(v => !v)} style={{ marginTop: 6, minHeight: 32, font: "800 13px var(--sans)", color: "var(--fire-2)" }}>{more ? tr("Leer menos") : tr("Leer más")}</button>}
              </div>
            )}
            {p.acting.length > 0 && p.directing.length > 0 && (
              <div className="pad" style={{ display: "flex", gap: 6, marginTop: 18 }}>
                <button className={`tap chip${tab === "acting" ? " on" : ""}`} aria-pressed={tab === "acting"} onClick={() => setTab("acting")}>{tr("Ha salido en")} {p.acting.length}</button>
                <button className={`tap chip${tab === "directing" ? " on" : ""}`} aria-pressed={tab === "directing"} onClick={() => setTab("directing")}>{tr("Ha dirigido o escrito")} {p.directing.length}</button>
              </div>
            )}
            <div className="label pad" style={{ margin: "20px 0 10px" }}>{tab === "acting" ? tr("Series y pelis") : tr("Detrás de la cámara")}</div>
            <div className="grid">{list.map(m => <MediaCard key={keyOf(m)} m={m} />)}</div>
          </>
        )}
      </div>
    </div>
  );
}

/** Buscar: gente de HYPE (tus amigos) por su nombre o su correo */
export function HypePeopleRow({ query }: { query: string }) {
  const { following, follow, unfollow, user } = useHype();
  const found = usePeopleSearch(user ? query : "");
  if (!found?.length) return null;
  return (
    <section style={{ marginBottom: 18 }}>
      <div className="label pad" style={{ marginBottom: 10 }}>{tr("En HYPE")}</div>
      <div className="hrow" style={{ gap: 14 }}>
        {found.map(p => {
          const on = following.includes(p.id);
          return (
            <div key={p.id} style={{ width: 92, flexShrink: 0, display: "grid", justifyItems: "center", gap: 6, textAlign: "center" }}>
              <Avatar name={p.name} hue={p.hue} src={p.avatar} size={64} />
              <span style={{ font: "800 12.5px/1.2 var(--sans)" }}>{p.name}</span>
              <button className="tap" onClick={() => (on ? unfollow(p.id) : follow(p.id))} aria-pressed={on}
                style={{ minHeight: 30, padding: "0 12px", borderRadius: 999, font: "800 11.5px var(--sans)", background: on ? "var(--raised)" : "var(--flame-deep)", color: "#fff" }}>{on ? tr("Siguiendo") : tr("Seguir")}</button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
