import { tr } from "../i18n";
import { useEffect, useRef, useState } from "react";
import { IMG, cleanProviders, details, providerLink } from "../api";
import { keyOf, useHype } from "../store";
import type { Detail, Provider } from "../types";
import { I, Poster, ProviderBadge } from "../components/ui";
import { OpinionesPreview, SeenCard, useHypeScore } from "./Social";
import { PorDondeVas } from "./Capitulos";
import { AddToList, PlanButton } from "./Listas";
import { Parecidas, RemindButton } from "./Descubrir";

export function ProviderRow({ p, mine, href }: { p: Provider; mine: boolean; href?: string }) {
  const body = (
    <>
      <ProviderBadge p={p} size={38} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", font: "700 14px var(--sans)" }}>{p.name}</span>
        {mine && <span style={{ display: "inline-block", marginTop: 4, padding: "3px 7px", borderRadius: 6, background: "var(--flash)", color: "var(--on-flash)", font: "800 10.5px var(--sans)" }}>{tr("La tienes")}</span>}
      </span>
      {href && (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "8px 12px", borderRadius: 10, background: mine ? "var(--flame-deep)" : "rgba(255,243,236,.08)", color: "#fff", font: "800 12px var(--sans)", whiteSpace: "nowrap" }}>
          {tr("Ver")} <span aria-hidden>↗</span>
        </span>
      )}
    </>
  );
  const style = { display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderTop: "1px solid var(--line)", color: "inherit", textDecoration: "none" } as const;
  return href
    ? <a href={href} target="_blank" rel="noopener noreferrer" style={style} aria-label={tr("Ver en {0}", p.name)}>{body}</a>
    : <div style={style}>{body}</div>;
}

/** Reparto y dirección: se toca un nombre y se abre su ficha */
function People({ d }: { d: Detail }) {
  const { setPersonId, go } = useHype();
  const all = [...(d.directors ?? []).map(p => ({ ...p, role: d.type === "tv" ? tr("Creación") : tr("Dirección") })), ...(d.castPeople ?? []).map(p => ({ ...p, role: "" }))];
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
      {all.map(p => (
        <button key={`${p.id}-${p.role}`} className="tap chip" onClick={() => { setPersonId(p.id); go("persona"); }} style={{ padding: "6px 11px", fontSize: 12.5 }}>
          {p.name}{p.role && <span className="muted" style={{ fontWeight: 600 }}> · {p.role}</span>}
        </button>
      ))}
    </div>
  );
}

export function Detalle() {
  const { current, back, inRadar, addToRadar, removeFromRadar, myPlatforms, notify, showcase, watched } = useHype();
  const [d, setD] = useState<Detail | null>(null);
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [sound, setSound] = useState(false);
  const video = useRef<HTMLIFrameElement>(null);
  const quiet = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hype = useHypeScore(current, refresh);

  useEffect(() => {
    if (!current) return;
    setD(null);
    setPlaying(false);
    setSound(false);
    details(current.type, current.id).then(setD).catch(() => setFailed(true));
  }, [current]);

  useEffect(() => {
    if (!d?.trailer || showcase || quiet) return;
    const t = setTimeout(() => setPlaying(true), 1200);
    return () => clearTimeout(t);
  }, [d?.trailer, showcase, quiet]);
  const toggleSound = () => {
    const on = !sound;
    video.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func: on ? "unMute" : "mute", args: [] }), "*");
    if (on) video.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func: "setVolume", args: [80] }), "*");
    setSound(on);
  };

  if (!current) return null;
  const m = d ?? current;
  const saved = inRadar(m);
  const backdrop = IMG(d?.backdrop, "w780");
  const meta = [
    m.type === "movie" ? tr("Peli") : tr("Serie"),
    m.year,
    d?.runtime && m.type === "movie" ? `${Math.floor(d.runtime / 60)} h ${d.runtime % 60} min` : undefined,
    d?.seasons ? (d.seasons === 1 ? tr("1 temporada") : tr("{0} temporadas", d.seasons)) : undefined,
  ].filter(Boolean).join(" · ");

  const toggle = () => {
    if (saved) {
      removeFromRadar(m);
      notify({ title: tr("Quitada del radar"), text: tr("Ya no seguimos «{0}».", m.title) });
    } else addToRadar(m, d?.where.stream ?? []);
  };

  const stream = showcase ? cleanProviders(d?.where.stream ?? []) : d?.where.stream ?? [];
  const sortedStream = [...stream].sort((a, b) => Number(myPlatforms.includes(b.id)) - Number(myPlatforms.includes(a.id)));
  const seen = !showcase && !!watched[keyOf(m)];
  // En la web, como siempre; en la app, nunca mandamos a TMDB
  const linkFor = (p: Provider) => (showcase ? providerLink(p, m.title, d?.where.link) : providerLink(p, m.title));
  const extra = [...(d?.where.rent ?? []), ...(d?.where.buy ?? [])].filter((p, i, arr) => arr.findIndex(x => x.id === p.id) === i && !stream.some(s => s.id === p.id));

  return (
    <div className="screen">
      <div className="scroll">
        <div style={{ position: "relative", minHeight: 230 }}>
          {backdrop && <img src={backdrop} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: playing ? 0 : showcase ? 0.55 : 0.8, transition: "opacity .8s 2.2s" }} />}
          <button className="tap icon-btn" onClick={back} aria-label={tr("Volver")} style={{ position: "absolute", top: 12, left: 12, background: "rgba(18,12,10,.6)", border: 0, zIndex: 2 }}>{I.back}</button>
          {playing && d?.trailer && (
            <div aria-hidden className="hero-video">
              <iframe ref={video} tabIndex={-1} title={tr("Tráiler de {0}", m.title)}
                src={`https://www.youtube-nocookie.com/embed/${d.trailer}?autoplay=1&mute=1&controls=0&loop=1&playlist=${d.trailer}&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1&enablejsapi=1&hl=es&cc_lang_pref=es&origin=${encodeURIComponent(location.origin)}`}
                allow="autoplay; encrypted-media" />
            </div>
          )}
          <div style={{ position: "absolute", inset: 0, background: showcase ? "linear-gradient(180deg, rgba(18,12,10,.2), var(--bg) 92%)" : "linear-gradient(180deg, rgba(18,12,10,.35) 0%, rgba(18,12,10,0) 22%, rgba(18,12,10,0) 52%, rgba(18,12,10,.75) 80%, var(--bg) 100%)", pointerEvents: "none" }} />
          {playing && (
            <button className="tap" onClick={toggleSound} aria-label={sound ? tr("Quitar el sonido del tráiler") : tr("Poner el sonido del tráiler")} aria-pressed={sound}
              style={{ position: "absolute", top: 12, right: 12, zIndex: 2, display: "inline-flex", alignItems: "center", gap: 7, minHeight: 40, padding: "0 13px 0 11px", borderRadius: 999, background: "rgba(18,12,10,.66)", color: "#fff", font: "800 12.5px var(--sans)", backdropFilter: "blur(8px)" }}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" />
                {sound ? <><path d="M16.5 8.5a5 5 0 0 1 0 7" /><path d="M19 6a8.5 8.5 0 0 1 0 12" /></> : <><path d="M17 9l5 5" /><path d="M22 9l-5 5" /></>}
              </svg>
              {tr("Tráiler")}
            </button>
          )}
          <div style={{ position: "relative", display: "flex", gap: 16, alignItems: "flex-end", padding: "70px 20px 0" }}>
            <div style={{ width: 112, flexShrink: 0, boxShadow: "0 20px 40px rgba(0,0,0,.5)", borderRadius: 14 }}><Poster m={m} width={112} /></div>
            <div style={{ minWidth: 0, paddingBottom: 4 }}>
              <h1 className="h1" style={{ fontSize: 23, lineHeight: 1.08 }}>{m.title}</h1>
              <div className="muted" style={{ fontSize: 13, marginTop: 8 }}>{meta}</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 14px", marginTop: 8 }}>
                {typeof m.rating === "number" && m.rating > 0 && (
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 5, font: "800 13px var(--sans)" }} title={tr("Nota de la crítica y el público en TMDB")}>
                    <span style={{ width: 14, height: 14, display: "grid", color: "var(--flash)" }}>{I.star}</span>{m.rating.toFixed(1)}
                  </div>
                )}
                {hype && (
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 5, font: "800 13px var(--sans)" }} aria-label={tr("Nota de la gente de HYPE: {0} sobre 10, {1} notas", hype.score, hype.votes)}>
                    <span style={{ width: 14, height: 14, display: "grid", color: "var(--fire)" }}>{I.flame}</span>
                    {hype.score.toFixed(1)}
                    <span style={{ font: "700 11px var(--sans)", color: "var(--low)" }}>{tr("HYPE ·")} {hype.votes}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="pad" style={{ marginTop: 18 }}>
          {showcase ? (
            <button className={`tap btn ${saved ? "ghost" : "primary"}`} onClick={toggle} aria-pressed={saved}>
              <span style={{ width: 18, height: 18, display: "grid" }}>{saved ? I.check : I.flame}</span>
              {saved ? tr("En tu radar") : tr("Me da HYPE · Añadir al radar")}
            </button>
          ) : (
            <SeenCard d={d} m={m} onPublished={() => setRefresh(r => r + 1)}
              hypeButton={
                <button className={`tap btn ${saved ? "ghost" : "primary"}`} onClick={toggle} aria-pressed={saved} style={{ minHeight: 52, padding: "0 14px" }}>
                  <span style={{ width: 18, height: 18, display: "grid" }}>{saved ? I.check : I.flame}</span>
                  {saved ? tr("En tu radar") : tr("Me da HYPE")}
                </button>
              }
              circles={<><AddToList m={m} circle /><PlanButton m={m} /></>} />
          )}

          <h2 className="h2" style={{ margin: "26px 0 6px" }}>{tr("Dónde verla")}</h2>
          {!d && !failed ? (
            <div className="skel" style={{ height: 110 }} />
          ) : sortedStream.length ? (
            <div>{sortedStream.map(p => <ProviderRow key={p.id} p={p} mine={myPlatforms.includes(p.id)} href={linkFor(p)} />)}</div>
          ) : (
            <div style={{ padding: 14, borderRadius: 16, background: "var(--card)", border: "1px solid var(--line)", fontSize: 14 }}>
              <b>{tr("Aún no se puede ver en streaming en España.")}</b>
              <div className="muted" style={{ marginTop: 4 }}>{saved ? tr("La tienes en tu radar: te avisamos cuando llegue.") : tr("Añádela a tu radar y te avisamos cuando llegue.")}</div>
            </div>
          )}
          {extra.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <div className="label" style={{ marginBottom: 8 }}>{tr("De alquiler o compra")}</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{extra.map(p => <ProviderBadge key={p.id} p={p} size={34} />)}</div>
            </div>
          )}
          <div style={{ marginTop: 10, font: "500 11.5px var(--sans)", color: "var(--low)" }}>
            {tr("Disponibilidad en España: JustWatch")}
            {showcase && d?.where.link && <> · <a href={d.where.link} target="_blank" rel="noopener noreferrer" style={{ color: "var(--fire-2)" }}>{tr("ver todas las opciones")}</a></>}
          </div>

          {!showcase && !seen && d && d.type === "tv" && (d.seasonList?.length ?? 0) > 0 && <PorDondeVas d={d} />}
          {!showcase && !seen && <RemindButton d={d} />}

          {d && d.genres.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 24 }}>{d.genres.map(g => <span key={g} className="chip" style={{ padding: "6px 11px", fontSize: 12 }}>{g}</span>)}</div>
          )}
          {m.overview && <p style={{ margin: "16px 0 0", fontSize: 15, lineHeight: 1.55, color: "var(--mid)" }}>{m.overview}</p>}
          {d && d.cast.length > 0 && (
            <div style={{ marginTop: 18, paddingBottom: showcase ? 30 : 0 }}>
              <div className="label" style={{ marginBottom: 6 }}>{tr("Reparto")}</div>
              {showcase || !d.castPeople?.length ? <div style={{ fontSize: 14 }}>{d.cast.join(" · ")}</div> : <People d={d} />}
            </div>
          )}
          {failed && <div className="muted" style={{ padding: "20px 0" }}>{tr("No hemos podido cargar la ficha. Revisa la conexión.")}</div>}
          {!showcase && <OpinionesPreview m={m} refresh={refresh} />}
          {!showcase && <div style={{ paddingBottom: 26 }}><Parecidas m={m} /></div>}
        </div>
      </div>
    </div>
  );
}

