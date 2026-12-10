import { useEffect, useState } from "react";
import { IMG, cleanProviders, details, opensSearch, providerLink } from "../api";
import { useHype } from "../store";
import type { Detail, Provider } from "../types";
import { I, Poster, ProviderBadge } from "../components/ui";
import { SeenCard, useHypeScore } from "./Social";
import { PorDondeVas } from "./Capitulos";

function ProviderRow({ p, mine, href }: { p: Provider; mine: boolean; href?: string }) {
  const body = (
    <>
      <ProviderBadge p={p} size={38} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", font: "700 14px var(--sans)" }}>{p.name}</span>
        {mine && <span style={{ display: "inline-block", marginTop: 4, padding: "3px 7px", borderRadius: 6, background: "var(--flash)", color: "var(--on-flash)", font: "800 10.5px var(--sans)" }}>La tienes</span>}
      </span>
      {href && (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "8px 12px", borderRadius: 10, background: mine ? "var(--flame-deep)" : "rgba(255,243,236,.08)", color: "#fff", font: "800 12px var(--sans)", whiteSpace: "nowrap" }}>
          Ver <span aria-hidden>↗</span>
        </span>
      )}
    </>
  );
  const style = { display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderTop: "1px solid var(--line)", color: "inherit", textDecoration: "none" } as const;
  return href
    ? <a href={href} target="_blank" rel="noopener noreferrer" style={style} aria-label={`Ver en ${p.name}`}>{body}</a>
    : <div style={style}>{body}</div>;
}

export function Detalle() {
  const { current, back, inRadar, addToRadar, removeFromRadar, myPlatforms, notify, showcase } = useHype();
  const [d, setD] = useState<Detail | null>(null);
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [trailer, setTrailer] = useState(false);
  const hype = useHypeScore(current, refresh);

  useEffect(() => {
    if (!current) return;
    setD(null);
    setTrailer(false);
    details(current.type, current.id).then(setD).catch(() => setFailed(true));
  }, [current]);

  if (!current) return null;
  const m = d ?? current;
  const saved = inRadar(m);
  const backdrop = IMG(d?.backdrop, "w780");
  const meta = [
    m.type === "movie" ? "Peli" : "Serie",
    m.year,
    d?.runtime && m.type === "movie" ? `${Math.floor(d.runtime / 60)} h ${d.runtime % 60} min` : undefined,
    d?.seasons ? `${d.seasons} temporada${d.seasons === 1 ? "" : "s"}` : undefined,
  ].filter(Boolean).join(" · ");

  const toggle = () => {
    if (saved) {
      removeFromRadar(m);
      notify({ title: "Quitada del radar", text: `Ya no seguimos «${m.title}».` });
    } else addToRadar(m, d?.where.stream ?? []);
  };

  const stream = showcase ? cleanProviders(d?.where.stream ?? []) : d?.where.stream ?? [];
  const sortedStream = [...stream].sort((a, b) => Number(myPlatforms.includes(b.id)) - Number(myPlatforms.includes(a.id)));
  const watchOn = showcase ? null : sortedStream.find(p => myPlatforms.includes(p.id)) ?? null;
  const linkFor = (p: Provider) => providerLink(p, m.title, d?.where.link);
  const extra = [...(d?.where.rent ?? []), ...(d?.where.buy ?? [])].filter((p, i, arr) => arr.findIndex(x => x.id === p.id) === i && !stream.some(s => s.id === p.id));

  return (
    <div className="screen">
      <div className="scroll">
        <div style={{ position: "relative", minHeight: 230 }}>
          {backdrop && <img src={backdrop} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.55 }} />}
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(18,12,10,.2), var(--bg) 92%)" }} />
          <button className="tap icon-btn" onClick={back} aria-label="Volver" style={{ position: "absolute", top: 12, left: 12, background: "rgba(18,12,10,.6)", border: 0, zIndex: 2 }}>{I.back}</button>
          {!showcase && d?.trailer && (
            <button className="tap" onClick={() => setTrailer(true)} style={{ position: "absolute", top: 12, right: 12, zIndex: 2, display: "inline-flex", alignItems: "center", gap: 8, minHeight: 40, padding: "0 14px 0 10px", borderRadius: 999, background: "rgba(18,12,10,.66)", color: "#fff", font: "800 13px var(--sans)", backdropFilter: "blur(8px)" }}>
              <span style={{ width: 24, height: 24, borderRadius: "50%", background: "var(--flame-deep)", display: "grid", placeItems: "center" }}><svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M2 1l7 4-7 4z" fill="#fff" /></svg></span>
              Ver tráiler
            </button>
          )}
          <div style={{ position: "relative", display: "flex", gap: 16, alignItems: "flex-end", padding: "70px 20px 0" }}>
            <div style={{ width: 112, flexShrink: 0, boxShadow: "0 20px 40px rgba(0,0,0,.5)", borderRadius: 14 }}><Poster m={m} width={112} /></div>
            <div style={{ minWidth: 0, paddingBottom: 4 }}>
              <h1 className="h1" style={{ fontSize: 23, lineHeight: 1.08 }}>{m.title}</h1>
              <div className="muted" style={{ fontSize: 13, marginTop: 8 }}>{meta}</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 14px", marginTop: 8 }}>
                {typeof m.rating === "number" && m.rating > 0 && (
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 5, font: "800 13px var(--sans)" }} title="Nota de la crítica y el público en TMDB">
                    <span style={{ width: 14, height: 14, display: "grid", color: "var(--flash)" }}>{I.star}</span>{m.rating.toFixed(1)}
                  </div>
                )}
                {hype && (
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 5, font: "800 13px var(--sans)" }} aria-label={`Nota de la gente de HYPE: ${hype.score} sobre 10, ${hype.votes} notas`}>
                    <span style={{ width: 14, height: 14, display: "grid", color: "var(--fire)" }}>{I.flame}</span>
                    {hype.score.toFixed(1)}
                    <span style={{ font: "700 11px var(--sans)", color: "var(--low)" }}>HYPE · {hype.votes}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="pad" style={{ marginTop: 18 }}>
          {watchOn && (
            <a href={linkFor(watchOn)} target="_blank" rel="noopener noreferrer" className="tap" style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", marginBottom: 10, borderRadius: 18, background: "var(--flame-deep)", color: "#fff", textDecoration: "none" }}>
              <ProviderBadge p={watchOn} size={38} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", font: "800 16px var(--sans)" }}>Ver en {watchOn.name} <span aria-hidden>↗</span></span>
                <span style={{ display: "block", font: "600 12px var(--sans)", opacity: 0.88, marginTop: 2 }}>{opensSearch(watchOn) ? `Se abre ${watchOn.name} con «${m.title}» ya buscada` : "Te llevamos directo a donde verla"}</span>
              </span>
            </a>
          )}
          <button className={`tap btn ${saved ? "ghost" : "primary"}`} onClick={toggle} aria-pressed={saved}>
            <span style={{ width: 18, height: 18, display: "grid" }}>{saved ? I.check : I.flame}</span>
            {saved ? "En tu radar" : "Me da HYPE · Añadir al radar"}
          </button>
          {!showcase && <SeenCard d={d} m={m} onPublished={() => setRefresh(r => r + 1)} />}
          {!showcase && d && d.type === "tv" && (d.seasonList?.length ?? 0) > 0 && <PorDondeVas d={d} />}

          <h2 className="h2" style={{ margin: "26px 0 6px" }}>Dónde verla</h2>
          {!d && !failed ? (
            <div className="skel" style={{ height: 110 }} />
          ) : sortedStream.length ? (
            <div>{sortedStream.map(p => <ProviderRow key={p.id} p={p} mine={myPlatforms.includes(p.id)} href={linkFor(p)} />)}</div>
          ) : (
            <div style={{ padding: 14, borderRadius: 16, background: "var(--card)", border: "1px solid var(--line)", fontSize: 14 }}>
              <b>Aún no se puede ver en streaming en España.</b>
              <div className="muted" style={{ marginTop: 4 }}>{saved ? "La tienes en tu radar: te avisamos cuando llegue." : "Añádela a tu radar y te avisamos cuando llegue."}</div>
            </div>
          )}
          {extra.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <div className="label" style={{ marginBottom: 8 }}>De alquiler o compra</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{extra.map(p => <ProviderBadge key={p.id} p={p} size={34} />)}</div>
            </div>
          )}
          <div style={{ marginTop: 10, font: "500 11.5px var(--sans)", color: "var(--low)" }}>
            Disponibilidad en España: JustWatch
            {d?.where.link && <> · <a href={d.where.link} target="_blank" rel="noopener noreferrer" style={{ color: "var(--fire-2)" }}>ver todas las opciones</a></>}
          </div>

          {d && d.genres.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 24 }}>{d.genres.map(g => <span key={g} className="chip" style={{ padding: "6px 11px", fontSize: 12 }}>{g}</span>)}</div>
          )}
          {m.overview && <p style={{ margin: "16px 0 0", fontSize: 15, lineHeight: 1.55, color: "var(--mid)" }}>{m.overview}</p>}
          {d && d.cast.length > 0 && (
            <div style={{ marginTop: 18, paddingBottom: 30 }}>
              <div className="label" style={{ marginBottom: 6 }}>Reparto</div>
              <div style={{ fontSize: 14 }}>{d.cast.join(" · ")}</div>
            </div>
          )}
          {failed && <div className="muted" style={{ padding: "20px 0" }}>No hemos podido cargar la ficha. Revisa la conexión.</div>}
        </div>
      </div>
      {trailer && d?.trailer && (
        <div role="dialog" aria-modal="true" aria-label={`Tráiler de ${m.title}`} onClick={() => setTrailer(false)}
          style={{ position: "absolute", inset: 0, zIndex: 50, background: "rgba(8,5,4,.92)", display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 0 40px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 16px 12px" }}>
            <span style={{ font: "800 15px var(--display)", letterSpacing: "-.02em" }}>{m.title}</span>
            <button className="tap icon-btn" onClick={() => setTrailer(false)} aria-label="Cerrar tráiler" style={{ border: 0, background: "rgba(255,243,236,.1)" }}>{I.close}</button>
          </div>
          <div className="trailer-in" onClick={e => e.stopPropagation()} style={{ position: "relative", width: "100%", aspectRatio: "16 / 9", background: "#000" }}>
            <iframe src={`https://www.youtube-nocookie.com/embed/${d.trailer}?autoplay=1&playsinline=1&rel=0&modestbranding=1`} title={`Tráiler de ${m.title}`}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }} />
          </div>
        </div>
      )}
    </div>
  );
}

