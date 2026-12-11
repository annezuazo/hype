import { tr, fmtDate } from "../i18n";
import { useEffect, useState } from "react";
import { season } from "../api";
import { useHype } from "../store";
import type { Detail, Episode } from "../types";

const fmtDay = (iso?: string) => (iso ? fmtDate(new Date(iso + "T12:00:00"), { day: "numeric", month: "short" }) : "");
const isFuture = (iso?: string) => !!iso && Date.parse(iso + "T23:59:59") > Date.now();

/** «Por dónde vas»: en qué capítulo estás de una serie */
export function PorDondeVas({ d }: { d: Detail }) {
  const { progress, setProgress, watched, markWatched, notify } = useHype();
  const seasons = d.seasonList ?? [];
  const p = progress[d.id] ?? { s: seasons[0]?.n ?? 1, e: 0 };
  const [view, setView] = useState(p.s);
  const [eps, setEps] = useState<Episode[] | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => { setView((progress[d.id] ?? { s: seasons[0]?.n ?? 1 }).s); }, [d.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setEps(null); season(d.id, view).then(setEps).catch(() => setEps([])); }, [d.id, view]);
  if (!seasons.length) return null;

  const countOf = (n: number) => seasons.find(x => x.n === n)?.episodes ?? 0;
  const idx = seasons.findIndex(x => x.n === p.s);
  const total = seasons.reduce((a, x) => a + x.episodes, 0);
  const done = seasons.slice(0, Math.max(0, idx)).reduce((a, x) => a + x.episodes, 0) + p.e;
  // Siguiente capítulo
  let next: { s: number; e: number } | null = p.e < countOf(p.s) ? { s: p.s, e: p.e + 1 } : seasons[idx + 1] ? { s: seasons[idx + 1].n, e: 1 } : null;
  const nextInfo = next && next.s === view ? eps?.find(x => x.n === next!.e) : undefined;
  if (next && nextInfo && isFuture(nextInfo.air)) next = null;
  const started = p.e > 0 || idx > 0;
  const finished = done >= total;

  const set = (s: number, e: number) => {
    setProgress(d.id, s, e);
    const i = seasons.findIndex(x => x.n === s);
    const after = seasons.slice(0, i).reduce((a, x) => a + x.episodes, 0) + e;
    if (after >= total && !d.nextEpisode) {
      if (!watched[`tv-${d.id}`]) markWatched(d);
      notify({ title: tr("¡Serie terminada!"), text: tr("La hemos marcado como vista. ¿Le pones nota?") });
    }
  };
  const markNext = () => { if (next) { set(next.s, next.e); if (next.s !== view) setView(next.s); } };

  return (
    <section style={{ marginTop: 14, padding: 16, borderRadius: 20, background: "var(--card)", border: "1px solid var(--line)" }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10 }}>
        <h2 className="h2" style={{ fontSize: 16 }}>{tr("Por dónde vas")}</h2>
        <span style={{ font: "800 12.5px var(--sans)", color: finished ? "var(--flash)" : "var(--fire-2)" }}>
          {finished ? tr("¡Al día!") : started ? tr("T{0} · Cap. {1} de {2}", p.s, p.e, countOf(p.s)) : tr("Sin empezar")}
        </span>
      </div>
      <div style={{ height: 8, borderRadius: 4, background: "var(--raised)", overflow: "hidden", marginTop: 10 }} role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={tr("Capítulos vistos")}>
        <div style={{ width: `${total ? (done / total) * 100 : 0}%`, height: "100%", background: "var(--flame)", transition: "width .4s" }} />
      </div>
      <div className="muted" style={{ font: "600 12px var(--sans)", marginTop: 6 }}>{tr("{0} de {1} capítulos", done, total)}{d.nextEpisode?.air ? tr(" · el próximo sale el {0}", fmtDay(d.nextEpisode.air)) : ""}</div>

      {next && (
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 14, padding: "12px 12px 12px 14px", borderRadius: 16, background: "var(--raised)" }}>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span className="label" style={{ display: "block" }}>{tr("Siguiente · T")}{next.s} E{next.e}</span>
            <span style={{ display: "block", font: "800 14.5px var(--sans)", marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nextInfo?.name ?? tr("Capítulo {0}", next.e)}</span>
          </span>
          <button className="tap" onClick={markNext} style={{ minHeight: 40, padding: "0 14px", borderRadius: 999, background: "var(--flame-deep)", color: "#fff", font: "800 12.5px var(--sans)", whiteSpace: "nowrap" }}>{tr("Lo he visto ✓")}</button>
        </div>
      )}

      <button className="tap" onClick={() => setOpen(o => !o)} aria-expanded={open} style={{ marginTop: 12, minHeight: 36, font: "800 13px var(--sans)", color: "var(--fire-2)" }}>{open ? tr("Ocultar capítulos") : tr("Ver capítulos")}</button>
      {open && (
        <div style={{ marginTop: 6 }}>
          {seasons.length > 1 && (
            <div className="hrow chips-row" style={{ margin: "0 -16px 8px", padding: "0 16px" }}>
              {seasons.map(x => <button key={x.n} className={`tap chip${view === x.n ? " on" : ""}`} aria-pressed={view === x.n} onClick={() => setView(x.n)} style={{ padding: "6px 12px", fontSize: 12.5 }}>{tr("Temporada")} {x.n}</button>)}
            </div>
          )}
          {!eps ? <div className="skel" style={{ height: 120 }} /> : eps.map(ep => {
            const seen = view < p.s ? seasons.findIndex(x => x.n === view) < idx : view === p.s && ep.n <= p.e;
            const future = isFuture(ep.air);
            return (
              <button key={ep.n} className="tap" disabled={future} onClick={() => (seen && view === p.s && ep.n === p.e ? set(view, ep.n - 1) : set(view, ep.n))}
                style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 48, borderTop: "1px solid var(--line)", color: "var(--ink)", textAlign: "left", opacity: future ? 0.5 : 1 }}>
                <span aria-hidden style={{ width: 24, height: 24, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center", background: seen ? "var(--flash)" : "transparent", border: seen ? 0 : "2px solid var(--line)", color: "var(--on-flash)", font: "900 12px var(--sans)" }}>{seen ? "✓" : ""}</span>
                <span style={{ width: 22, font: "800 12.5px var(--sans)", color: "var(--low)" }}>{ep.n}</span>
                <span style={{ flex: 1, minWidth: 0, font: "700 13.5px var(--sans)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ep.name}</span>
                <span className="muted" style={{ font: "600 12px var(--sans)", whiteSpace: "nowrap" }}>{future ? tr("Sale el {0}", fmtDay(ep.air)) : ep.runtime ? `${ep.runtime} min` : ""}</span>
                <span className="sr-only">{seen ? "visto" : tr("sin ver")}</span>
              </button>
            );
          })}
          <p className="muted" style={{ fontSize: 11.5, margin: "8px 0 0" }}>{tr("Toca un capítulo para marcar hasta ahí.")}</p>
        </div>
      )}
    </section>
  );
}
