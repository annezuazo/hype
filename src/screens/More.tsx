import { useEffect, useState } from "react";
import { discover, whereToWatch } from "../api";
import { keyOf, useHype } from "../store";
import type { Media, MediaType, Provider } from "../types";
import { shuffle } from "../util";
import { catByKey, catFor, catGenres } from "../genres";
import { DemoNote, Header, I, Poster, ProviderBadge } from "../components/ui";
import { radarStatus } from "./Home";

// ─── ¿Qué vemos? ────────────────────────────────────────────────────────────

const MOODS: { key: string; label: string; movie: number[]; tv: number[] }[] = [
  { key: "reir", label: "Reírme", movie: [35], tv: [35] },
  { key: "llorar", label: "Llorar a gusto", movie: [18], tv: [18] },
  { key: "miedo", label: "Pasar miedo", movie: [27], tv: [9648] },
  { key: "accion", label: "Acción", movie: [28, 12], tv: [10759] },
  { key: "amor", label: "Enamorarme", movie: [10749], tv: [18] },
  { key: "flipar", label: "Flipar", movie: [878, 14], tv: [10765] },
  { key: "intriga", label: "Intriga", movie: [53, 80, 9648], tv: [80, 9648] },
  { key: "familia", label: "Con peques", movie: [16, 10751], tv: [16, 10762] },
];
const TIMES = [{ k: 0, label: "Me da igual" }, { k: 95, label: "Hasta 1 h 35" }, { k: 120, label: "Hasta 2 h" }];

export function QueVemos() {
  const { myPlatforms, open, inRadar, addToRadar } = useHype();
  const [type, setType] = useState<MediaType>("tv");
  const [mood, setMood] = useState<string | null>(null);
  const [cat, setCat] = useState<string | null>(null);
  const [time, setTime] = useState(0);
  const [onlyMine, setOnlyMine] = useState(myPlatforms.length > 0);
  const [ideas, setIdeas] = useState<Media[] | null>(null);
  const [i, setI] = useState(0);
  const [loading, setLoading] = useState(false);
  const [where, setWhere] = useState<Provider[] | null>(null);

  const ask = async () => {
    setLoading(true);
    const m = MOODS.find(x => x.key === mood);
    const c = catByKey(cat);
    const base = { type, genres: c ? catGenres(c, type) : m ? m[type] : undefined, maxRuntime: type === "movie" && time ? time : undefined, providers: onlyMine ? myPlatforms : undefined };
    try {
      let res = await discover({ ...base, page: 1 + Math.floor(Math.random() * 3) });
      if (res.length < 5) res = await discover({ ...base, page: 1 });
      setIdeas(shuffle(res));
      setI(0);
    } catch {
      setIdeas([]);
    }
    setLoading(false);
  };

  const idea = ideas?.[i];
  useEffect(() => {
    setWhere(null);
    if (idea) whereToWatch(idea.type, idea.id).then(w => setWhere(w.stream)).catch(() => setWhere([]));
  }, [idea]);

  const ownWhere = where?.filter(p => myPlatforms.includes(p.id)) ?? [];

  if (ideas && idea) {
    return (
      <div className="screen">
        <Header title="¿Qué vemos?" back={false} right={<button className="tap chip" onClick={() => setIdeas(null)}>Filtros</button>} />
        <div className="scroll pad" style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingBottom: 14 }}>
          <div key={keyOf(idea)} className="a-rise" style={{ width: "100%", display: "grid", justifyItems: "center" }}>
            <div style={{ width: 190, boxShadow: "0 24px 60px rgba(255,90,31,.35)", borderRadius: 14 }}>
              <Poster m={idea} width={190} onClick={() => open(idea)} showFlame={inRadar(idea)} />
            </div>
            <h2 className="h1" style={{ fontSize: 22, textAlign: "center", marginTop: 16 }}>{idea.title}</h2>
            <div className="muted" style={{ fontSize: 13, marginTop: 6 }}>
              {idea.type === "movie" ? "Peli" : "Serie"}{idea.year ? ` · ${idea.year}` : ""}{idea.rating ? ` · ★ ${idea.rating.toFixed(1)}` : ""}
            </div>
            <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 10, minHeight: 30 }}>
              {where === null ? <span className="muted" style={{ fontSize: 12 }}>Mirando dónde está…</span>
                : (ownWhere.length ? ownWhere : where).slice(0, 4).map(p => <ProviderBadge key={p.id} p={p} size={28} />)}
              {where && ownWhere.length > 0 && <span style={{ font: "800 12px var(--sans)", color: "var(--flash)", marginLeft: 4 }}>La tienes</span>}
            </div>
            {idea.overview && <p className="muted" style={{ fontSize: 14, lineHeight: 1.5, textAlign: "center", margin: "12px 0 0", display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{idea.overview}</p>}
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr", gap: 10, padding: "10px 20px 14px", flexShrink: 0 }}>
          <button className="tap btn ghost" onClick={() => setI(n => n + 1)}><span style={{ width: 18, height: 18, display: "grid" }}>{I.shuffle}</span>Otra</button>
          {inRadar(idea)
            ? <button className="tap btn neon" onClick={() => open(idea)}>¡Esta! Ver ficha</button>
            : <button className="tap btn primary" onClick={() => addToRadar(idea, where ?? [])}><span style={{ width: 18, height: 18, display: "grid" }}>{I.flame}</span>Me da HYPE</button>}
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <Header title="¿Qué vemos?" />
      <DemoNote />
      <div className="scroll pad" style={{ paddingBottom: 14 }}>
        {ideas && !idea && (
          <div style={{ padding: 14, borderRadius: 16, background: "var(--card)", border: "1px solid var(--line)", marginBottom: 18, fontSize: 14 }}>
            {ideas.length ? "Se acabaron las ideas con estos filtros." : "No hemos encontrado nada con estos filtros."} Prueba a cambiar alguno.
          </div>
        )}
        <div className="label" style={{ marginBottom: 10 }}>Quiero ver</div>
        <div style={{ display: "flex", gap: 8 }}>
          {(["tv", "movie"] as MediaType[]).map(t => <button key={t} className={`tap chip${type === t ? " on" : ""}`} aria-pressed={type === t} onClick={() => { setType(t); const c = catByKey(cat); if (c && !catGenres(c, t)) setCat(null); }}>{t === "tv" ? "Una serie" : "Una peli"}</button>)}
        </div>

        <div className="label" style={{ margin: "22px 0 10px" }}>Me apetece</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {MOODS.map(m => <button key={m.key} className={`tap chip${mood === m.key ? " on" : ""}`} aria-pressed={mood === m.key} onClick={() => { setMood(mood === m.key ? null : m.key); setCat(null); }}>{m.label}</button>)}
        </div>

        <div className="label" style={{ margin: "22px 0 10px" }}>O elige categoría</div>
        <div className="hrow chips-row" style={{ gap: 8, margin: "0 -20px" }}>
          {catFor(type).map(c => (
            <button key={c.key} className={`tap chip${cat === c.key ? " on" : ""}`} aria-pressed={cat === c.key} onClick={() => { setCat(cat === c.key ? null : c.key); setMood(null); }} style={{ flexShrink: 0, whiteSpace: "nowrap" }}>{c.es}</button>
          ))}
        </div>

        {type === "movie" && (
          <>
            <div className="label" style={{ margin: "22px 0 10px" }}>Tengo tiempo para</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {TIMES.map(x => <button key={x.k} className={`tap chip${time === x.k ? " on" : ""}`} aria-pressed={time === x.k} onClick={() => setTime(x.k)}>{x.label}</button>)}
            </div>
          </>
        )}

        {myPlatforms.length > 0 && (
          <button className="tap" role="switch" aria-checked={onlyMine} onClick={() => setOnlyMine(v => !v)}
            style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", marginTop: 26, padding: "14px 0", borderTop: "1px solid var(--line)", borderBottom: "1px solid var(--line)" }}>
            <span style={{ font: "700 14px var(--sans)" }}>Solo en mis plataformas</span>
            <span style={{ width: 44, height: 26, borderRadius: 13, background: onlyMine ? "var(--fire)" : "var(--line)", position: "relative", transition: "background .2s" }}>
              <span style={{ position: "absolute", top: 3, left: onlyMine ? 21 : 3, width: 20, height: 20, borderRadius: "50%", background: "#fff", transition: "left .2s" }} />
            </span>
          </button>
        )}
      </div>
      <div style={{ padding: "10px 20px 14px", flexShrink: 0 }}>
        <button className="tap btn primary" onClick={ask} disabled={loading}>
          <span style={{ width: 18, height: 18, display: "grid" }}>{I.dice}</span>{loading ? "Buscando…" : "DAME IDEAS"}
        </button>
      </div>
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
      <Header title="Tu radar" right={
        <div style={{ display: "flex", gap: 8 }}>
          <button className="tap icon-btn" onClick={() => go("listas")} aria-label="Tus listas">{I.list}</button>
          <button className="tap icon-btn" onClick={() => go("calendario")} aria-label="Calendario de estrenos">{I.calendar}</button>
        </div>
      } />
      {radar.length === 0 ? (
        <div style={{ flex: 1, display: "grid", placeItems: "center", padding: "0 34px 40px", textAlign: "center" }}>
          <div>
            <div style={{ width: 84, height: 84, margin: "0 auto 20px", borderRadius: "50%", display: "grid", placeItems: "center", background: "rgba(255,90,31,.14)", color: "var(--fire-2)", boxShadow: "0 0 50px rgba(255,90,31,.25)" }}>
              <span style={{ width: 38, height: 38, display: "grid" }}>{I.flame}</span>
            </div>
            <div className="h2" style={{ fontSize: 20 }}>Nada en el radar todavía</div>
            <p className="muted" style={{ fontSize: 14, margin: "10px 0 20px" }}>Guarda las series y pelis que te dan hype y te diremos dónde verlas y cuándo llegan.</p>
            <button className="tap btn primary" onClick={() => go("buscar")}>Buscar algo</button>
          </div>
        </div>
      ) : (
        <div className="scroll" style={{ padding: "0 20px 14px" }}>
          <div className="label" style={{ marginBottom: 6 }}>{ready} de {radar.length} ya se pueden ver</div>
          {rows.map(({ r, st }) => (
            <div key={keyOf(r)} style={{ display: "flex", gap: 14, alignItems: "center", padding: "12px 0", borderTop: "1px solid var(--line)" }}>
              <div style={{ width: 56, flexShrink: 0 }}><Poster m={r} width={56} onClick={() => open({ id: r.id, type: r.type, title: r.title, year: r.year, poster: r.poster })} /></div>
              <button className="tap" style={{ flex: 1, minWidth: 0 }} onClick={() => open({ id: r.id, type: r.type, title: r.title, year: r.year, poster: r.poster })}>
                <div style={{ font: "800 15px/1.2 var(--sans)" }}>{r.title}</div>
                <div className="muted" style={{ fontSize: 12, marginTop: 3 }}>{r.type === "movie" ? "Peli" : "Serie"}{r.year ? ` · ${r.year}` : ""}</div>
                <span style={{ display: "inline-block", marginTop: 7, padding: "4px 8px", borderRadius: 7, font: "800 11px var(--sans)", background: st.ok ? "var(--flash)" : "var(--raised)", color: st.ok ? "var(--on-flash)" : "var(--mid)" }}>{st.text}</span>
              </button>
              <button className="tap" onClick={() => removeFromRadar(r)} aria-label={`Quitar ${r.title} del radar`} style={{ width: 32, height: 32, display: "grid", placeItems: "center", color: "var(--low)" }}>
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
