import { enablePush, disablePush, pushState, sendTestPush, type PushState } from "../lib/push";
import { useEffect, useState } from "react";
import { discover, whereToWatch } from "../api";
import { keyOf, useHype } from "../store";
import type { Media, MediaType, Provider } from "../types";
import { shuffle } from "../util";
import { catByKey, catFor, catGenres } from "../genres";
import { DemoNote, Header, I, Poster, ProviderBadge } from "../components/ui";
import { radarStatus } from "./Home";
import { install, isIOS, isStandalone } from "../notify";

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
  const [allCats, setAllCats] = useState(false);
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
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {(allCats ? catFor(type) : catFor(type).slice(0, 8)).map(c => (
            <button key={c.key} className={`tap chip${cat === c.key ? " on" : ""}`} aria-pressed={cat === c.key} onClick={() => { setCat(cat === c.key ? null : c.key); setMood(null); }}>{c.es}</button>
          ))}
          {!allCats && <button className="tap chip" onClick={() => setAllCats(true)} style={{ color: "var(--fire-2)" }}>Ver todas ({catFor(type).length})</button>}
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
      <Header title="Tu radar" />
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

export function Ajustes() {
  const { myPlatforms, platformNames, go, resetAll, radar, notify, isCloud, user, cloud, accessToken, watched, publicName, deleteAccount } = useHype();
  const [delStep, setDelStep] = useState(0);
  const seenCount = Object.keys(watched).length;
  const doDelete = async () => {
    if (delStep < 2) { setDelStep(delStep + 1); return; }
    const ok = await deleteAccount();
    if (!ok) { notify({ title: "No se ha podido", text: "No hemos podido borrar la cuenta. Prueba otra vez." }); setDelStep(0); }
  };
  const [push, setPush] = useState<PushState | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  useEffect(() => { pushState().then(setPush).catch(() => setPush("unsupported")); }, []);

  const togglePush = async () => {
    if (!cloud || pushBusy) return;
    setPushBusy(true);
    try {
      const next = push === "on" ? await disablePush(cloud) : await enablePush(cloud);
      setPush(next);
      if (next === "on") notify({ title: "Avisos activados", text: "Te avisaremos cuando algo de tu radar llegue a tus plataformas." });
      if (next === "denied") notify({ title: "Avisos bloqueados", text: "Actívalos en Ajustes del iPhone → Notificaciones → HYPE.", ms: 7000 });
    } catch {
      notify({ title: "No se ha podido", text: "No hemos podido activar los avisos. Prueba otra vez." });
    }
    setPushBusy(false);
  };

  const testPush = async () => {
    const token = await accessToken();
    if (!token) return;
    try {
      const r = await sendTestPush(token);
      notify({ title: "Aviso enviado", text: r.sent ? "Bloquea el móvil: te llegará en unos segundos." : "No hay ningún móvil con avisos activados." });
    } catch {
      notify({ title: "No se ha podido", text: "El servidor no ha podido enviar el aviso. Revisa las claves en Vercel." });
    }
  };
  const [canInstall, setCanInstall] = useState(install.available());
  const [help, setHelp] = useState(false);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => install.subscribe(() => setCanInstall(install.available())) as () => void, []);

  const doInstall = async () => {
    if (canInstall) { if (await install.prompt()) notify({ title: "¡Instalada!", text: "Ya tienes HYPE en tu pantalla de inicio." }); }
    else setHelp(h => !h);
  };

  const row = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, width: "100%", padding: "14px 0", borderTop: "1px solid var(--line)" } as const;

  return (
    <div className="screen">
      <Header title="Tú" />
      <div className="scroll" style={{ padding: "0 20px 20px" }}>
        {!isStandalone() && (
          <div style={{ padding: 16, borderRadius: 18, background: "linear-gradient(140deg, var(--fire), #e0245a)", marginBottom: 22 }}>
            <div style={{ font: "800 17px var(--display)", letterSpacing: "-.02em" }}>Instala HYPE</div>
            <div style={{ fontSize: 13, opacity: 0.85, marginTop: 6 }}>Con su icono, a pantalla completa y con avisos.</div>
            <button className="tap" onClick={doInstall} style={{ marginTop: 12, padding: "10px 16px", borderRadius: 12, background: "#fff", color: "#8a1d10", font: "800 13px var(--sans)" }}>{canInstall ? "INSTALAR" : "CÓMO INSTALARLA"}</button>
            {help && (
              <div style={{ fontSize: 13, lineHeight: 1.5, marginTop: 12 }}>
                {isIOS() ? <>En Safari: <b>Compartir</b> → <b>Añadir a pantalla de inicio</b>.</> : <>En Chrome: menú <b>⋮</b> → <b>Instalar aplicación</b>.</>}
              </div>
            )}
          </div>
        )}

        {isCloud && user && (
          <>
            <div className="label" style={{ marginBottom: 6 }}>Cuenta</div>
            <div style={row}>
              <span style={{ fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user.email}</span>
              <span style={{ font: "700 12px var(--sans)", color: "var(--low)", flexShrink: 0 }}>● En la nube</span>
            </div>

            <div className="label" style={{ margin: "22px 0 6px" }}>Avisos en este móvil</div>
            {push === "needs-install" ? (
              <div style={{ ...row, display: "block", fontSize: 13.5, lineHeight: 1.5, color: "var(--mid)" }}>
                Para recibir avisos en el iPhone, primero añade HYPE a tu pantalla de inicio: en Safari, <b style={{ color: "var(--ink)" }}>Compartir</b> → <b style={{ color: "var(--ink)" }}>Añadir a pantalla de inicio</b>. Luego ábrela desde el icono.
              </div>
            ) : push === "unsupported" ? (
              <div style={{ ...row, display: "block", fontSize: 13.5, color: "var(--mid)" }}>Este navegador no admite avisos. En iPhone necesitas iOS 16.4 o más.</div>
            ) : push === "not-configured" ? (
              <div style={{ ...row, display: "block", fontSize: 13.5, color: "var(--mid)" }}>Los avisos aún no están configurados en el servidor.</div>
            ) : push === "denied" ? (
              <div style={{ ...row, display: "block", fontSize: 13.5, lineHeight: 1.5, color: "var(--mid)" }}>
                Has bloqueado los avisos. Para activarlos: <b style={{ color: "var(--ink)" }}>Ajustes del iPhone → Notificaciones → HYPE</b> → Permitir notificaciones.
              </div>
            ) : (
              <>
                <button className="tap" onClick={togglePush} disabled={pushBusy || push === null} role="switch" aria-checked={push === "on"} style={row}>
                  <span style={{ textAlign: "left" }}>
                    <span style={{ fontSize: 14, display: "block" }}>Avisarme cuando llegue algo</span>
                    <span className="muted" style={{ fontSize: 12 }}>Aunque tengas la app cerrada</span>
                  </span>
                  <span style={{ width: 50, height: 30, borderRadius: 99, padding: 3, flexShrink: 0, background: push === "on" ? "var(--flame-deep)" : "var(--raised)", transition: "background .2s" }}>
                    <span style={{ display: "block", width: 24, height: 24, borderRadius: 99, background: "#fff", transform: `translateX(${push === "on" ? 20 : 0}px)`, transition: "transform .2s" }} />
                  </span>
                </button>
                {push === "on" && (
                  <button className="tap" onClick={testPush} style={{ ...row, color: "var(--fire-2)", font: "700 13px var(--sans)" }}>Enviar un aviso de prueba <span>→</span></button>
                )}
              </>
            )}
            <div style={{ height: 16 }} />
          </>
        )}

        <div className="label" style={{ marginBottom: 6 }}>Lo tuyo en HYPE</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginBottom: 22 }}>
          {([["wrapped", "Tu Wrapped", `${new Date().getFullYear()}`], ["amigos", "Amigos", publicName ?? "Sigue a gente"], ["match", "Tu match", "Gustos parecidos"]] as const).map(([s, t, sub]) => (
            <button key={s} className="tap" onClick={() => go(s)} style={{ padding: "14px 10px", borderRadius: 16, textAlign: "left", color: "var(--ink)", background: s === "wrapped" ? "var(--flame-deep)" : "var(--card)", border: s === "wrapped" ? 0 : "1px solid var(--line)" }}>
              <span style={{ display: "block", font: "800 13.5px var(--sans)" }}>{t}</span>
              <span style={{ display: "block", fontSize: 11.5, marginTop: 3, opacity: 0.8, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{sub}</span>
            </button>
          ))}
        </div>

        <div className="label" style={{ marginBottom: 6 }}>Mis plataformas</div>
        <button className="tap" onClick={() => go("plataformas")} style={row}>
          <span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {myPlatforms.length
              ? myPlatforms.slice(0, 7).map(id => <ProviderBadge key={id} p={{ id, name: platformNames[id] ?? "?" }} size={30} />)
              : <span className="muted" style={{ fontSize: 14 }}>Ninguna elegida</span>}
          </span>
          <span style={{ font: "700 13px var(--sans)", color: "var(--fire-2)", flexShrink: 0 }}>Editar</span>
        </button>

        <div className="label" style={{ margin: "22px 0 6px" }}>Tu radar</div>
        <div style={row}><span style={{ fontSize: 14 }}>Títulos guardados</span><b>{radar.length}</b></div>
        <div style={row}><span style={{ fontSize: 14 }}>Títulos vistos</span><b>{seenCount}</b></div>
        <div className="muted" style={{ fontSize: 12.5, lineHeight: 1.5, paddingTop: 4 }}>
          {isCloud && user
            ? "Revisamos tu radar cada día y cada vez que abres la app. Si algo llega a tus plataformas, te avisamos."
            : "Comprobamos tu radar cada vez que abres la app."}
        </div>

        <div className="label" style={{ margin: "26px 0 8px" }}>Datos</div>
        <div style={{ padding: 14, borderRadius: 16, background: "var(--card)", border: "1px solid var(--line)", fontSize: 12.5, lineHeight: 1.55, color: "var(--mid)" }}>
          <div style={{ font: "900 15px var(--display)", color: "#01b4e4", letterSpacing: "-.02em", marginBottom: 6 }}>TMDB</div>
          This product uses the TMDB API but is not endorsed or certified by TMDB.
          <div style={{ marginTop: 6 }}>Datos de pelis y series: <a href="https://www.themoviedb.org" target="_blank" rel="noopener noreferrer" style={{ color: "var(--fire-2)" }}>The Movie Database (TMDB)</a>. Disponibilidad en plataformas: <a href="https://www.justwatch.com" target="_blank" rel="noopener noreferrer" style={{ color: "var(--fire-2)" }}>JustWatch</a>.</div>
        </div>

        <button className="tap" onClick={() => (confirm ? resetAll() : setConfirm(true))}
          style={{ width: "100%", marginTop: 26, padding: 14, borderRadius: 14, border: `1px solid ${confirm ? "#ff5a6e" : "var(--line)"}`, color: confirm ? "#ff8a98" : "var(--mid)", font: "700 13px var(--sans)" }}>
          {isCloud && user
            ? (confirm ? "Pulsa otra vez para cerrar sesión" : "Cerrar sesión")
            : (confirm ? "Pulsa otra vez para borrarlo todo" : "Borrar mis datos de este móvil")}
        </button>
        {isCloud && user && (
          <>
            <button className="tap" onClick={doDelete}
              style={{ width: "100%", marginTop: 10, padding: 14, borderRadius: 14, border: `1px solid ${delStep ? "#ff5a6e" : "transparent"}`, color: delStep ? "#ff8a98" : "var(--low)", font: "700 13px var(--sans)" }}>
              {delStep === 0 ? "Borrar mi cuenta" : delStep === 1 ? "Se borrará todo: radar, vistos, opiniones y amigos. ¿Seguro?" : "Pulsa otra vez para borrarla para siempre"}
            </button>
            <div className="muted" style={{ fontSize: 11.5, lineHeight: 1.5, marginTop: 8, textAlign: "center" }}>Tus opiniones con llamas y tu nombre en HYPE los pueden ver otras personas con cuenta. Lo que marcas como visto sin opinar solo lo ves tú.</div>
          </>
        )}
      </div>
    </div>
  );
}
