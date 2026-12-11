import { tr } from "../i18n";
// Filtros «por apartados»: una lista corta con lo elegido en cada apartado; cada uno se abre al tocarlo.
// Los usan Buscar, «¿Qué vemos? → Solo yo» y «En grupo» (y el ordenador).
import { useState, type ReactNode } from "react";
import { CATEGORIES, catByKey, catFor, catGenres, catName } from "../genres";
import { NO_FILTERS, RATINGS, RUNTIMES, YEARS, type Filters } from "../lib/filters";
import type { MediaType } from "../types";
import { logoFor } from "../api";
import { ProviderBadge } from "./ui";

export const CAT_COLOR: Record<string, string> = {
  accion: "#f97316", thriller: "#ef4444", suspense: "#e11d48", terror: "#7c3aed", crimen: "#a16207", misterio: "#0ea5e9",
  comedia: "#eab308", drama: "#2563eb", romance: "#db2777", cifi: "#06b6d4", fantasia: "#8b5cf6", aventura: "#16a34a",
  animacion: "#22c55e", familia: "#f472b6", infantil: "#fb923c", documental: "#64748b", historia: "#b45309", belica: "#4d7c0f",
  musica: "#c026d3", western: "#92400e", reality: "#f43f5e", telenovela: "#be185d", talk: "#0891b2",
};

export type FilterSection = { key: string; title: string; value: string; active: boolean; body: ReactNode };

/** Lo que hay que pasar a TMDB (discover) para estos filtros y este tipo */
export function discoverFilters(f: Filters, t: MediaType) {
  const y = YEARS.find(x => x.key === f.years);
  const genres = [...new Set(f.cats.flatMap(k => { const c = catByKey(k); return c ? catGenres(c, t) ?? [] : []; }))];
  return { genres: genres.length ? genres : undefined, yearFrom: y?.from, yearTo: y?.to, minRating: f.minRating || undefined, maxRuntime: t === "movie" && f.maxRuntime ? f.maxRuntime : undefined, noMatch: f.cats.length > 0 && !genres.length };
}

const Opt = ({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) => (
  <button className="tap" role="radio" aria-checked={on} onClick={onClick}
    style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", minHeight: 46, color: "var(--ink)", font: `${on ? 800 : 600} 14.5px var(--sans)`, textAlign: "left" }}>
    {label}
    <span aria-hidden style={{ width: 22, height: 22, borderRadius: "50%", display: "grid", placeItems: "center", border: on ? 0 : "2px solid rgba(255,243,236,.22)", background: on ? "var(--flash)" : "transparent", color: "var(--on-flash)", font: "900 12px var(--sans)" }}>{on ? "✓" : ""}</span>
  </button>
);
const Radios = ({ children, label }: { children: ReactNode; label: string }) => <div role="radiogroup" aria-label={label} style={{ paddingBottom: 8 }}>{children}</div>;

/** Apartado «Dónde verlo» para elegir entre tus plataformas */
export function platformsSection(mine: number[], names: Record<number, string>, sel: number[], setSel: (v: number[]) => void, title = tr("Dónde verlo")): FilterSection {
  const all = !sel.length || sel.length === mine.length;
  return {
    key: "donde", title, active: !all,
    value: all ? (mine.length ? tr("Tus plataformas") : tr("Donde sea")) : sel.map(id => (names[id] ?? "").replace(/ Video$|\+$/, "")).filter(Boolean).slice(0, 2).join(", ") + (sel.length > 2 ? "…" : ""),
    body: mine.length ? (
      <div style={{ paddingBottom: 12 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {mine.map(id => {
            const on = sel.includes(id);
            const name = names[id] ?? "";
            return (
              <button key={id} className="tap" aria-pressed={on} aria-label={name} onClick={() => setSel(on ? sel.filter(x => x !== id) : [...sel, id])}
                style={{ display: "grid", justifyItems: "center", gap: 6, width: 64, color: on ? "var(--ink)" : "var(--low)" }}>
                <span style={{ position: "relative", borderRadius: 14, opacity: on ? 1 : 0.35 }}>
                  <ProviderBadge p={{ id, name, logo: logoFor(id) }} size={48} />
                  {on && <span aria-hidden style={{ position: "absolute", right: -5, bottom: -5, width: 20, height: 20, borderRadius: "50%", background: "var(--flash)", color: "var(--on-flash)", display: "grid", placeItems: "center", font: "900 11px var(--sans)", boxShadow: "0 0 0 2px #21150f" }}>✓</span>}
                </span>
                <span style={{ font: "700 11px var(--sans)", maxWidth: 64, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name.replace(/ Video$|\+$/, "")}</span>
              </button>
            );
          })}
        </div>
        <p className="muted" style={{ fontSize: 12.5, margin: "10px 0 0" }}>{tr("Toca para quitar o poner. Si no marcas ninguna, buscamos en todas.")}</p>
      </div>
    ) : <p className="muted" style={{ fontSize: 13, margin: "0 0 12px" }}>{tr("Aún no has marcado tus plataformas en «Tú».")}</p>,
  };
}

/** Los apartados de siempre: qué buscas, categorías, año, nota y duración */
export function filterSections(f: Filters, setF: (f: Filters) => void, opts: { hideType?: boolean; typeLabels?: [string, string, string] } = {}): FilterSection[] {
  const cats = f.type === "all" ? CATEGORIES : catFor(f.type);
  const [lAll, lTv, lMovie] = opts.typeLabels ?? [tr("Todo"), tr("Series"), tr("Pelis")];
  const y = YEARS.find(x => x.key === f.years);
  const out: FilterSection[] = [];
  if (!opts.hideType) out.push({
    key: "tipo", title: tr("Qué buscas"), active: f.type !== "all", value: f.type === "all" ? lAll : f.type === "tv" ? lTv : lMovie,
    body: <Radios label={tr("Qué buscas")}>{([["all", lAll], ["tv", lTv], ["movie", lMovie]] as const).map(([k, l]) => <Opt key={k} on={f.type === k} label={l} onClick={() => setF({ ...f, type: k, maxRuntime: k === "tv" ? 0 : f.maxRuntime, cats: k === "all" ? f.cats : f.cats.filter(c => { const x = catByKey(c); return x && catGenres(x, k); }) })} />)}</Radios>,
  });
  out.push({
    key: "cats", title: tr("Categorías"), active: f.cats.length > 0,
    value: f.cats.length ? f.cats.map(k => catName(catByKey(k)) || k).slice(0, 2).join(", ") + (f.cats.length > 2 ? ` +${f.cats.length - 2}` : "") : tr("Todas"),
    body: (
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, padding: "2px 0 14px" }}>
        {cats.map(c => {
          const on = f.cats.includes(c.key), col = CAT_COLOR[c.key] ?? "#ff5a1f";
          return (
            <button key={c.key} className="tap" aria-pressed={on} onClick={() => setF({ ...f, cats: on ? f.cats.filter(x => x !== c.key) : [...f.cats, c.key] })}
              style={{ height: 52, borderRadius: 14, padding: "0 12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, color: "var(--ink)", font: "800 13.5px var(--sans)", textAlign: "left",
                background: `linear-gradient(135deg, ${col}${on ? "" : "40"}, #1d1411 90%)`, boxShadow: on ? "inset 0 0 0 2px var(--ink)" : "inset 0 0 0 1px rgba(255,243,236,.06)" }}>
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{catName(c)}</span>
              {on && <span aria-hidden style={{ width: 20, height: 20, flexShrink: 0, borderRadius: "50%", background: "var(--ink)", color: "var(--bg)", display: "grid", placeItems: "center", font: "900 11px var(--sans)" }}>✓</span>}
            </button>
          );
        })}
      </div>
    ),
  });
  out.push({
    key: "anio", title: tr("Año"), active: !!y, value: y?.label ?? tr("Cualquiera"),
    body: <Radios label={tr("Año")}><Opt on={!f.years} label={tr("Cualquiera")} onClick={() => setF({ ...f, years: null })} />{YEARS.map(o => <Opt key={o.key} on={f.years === o.key} label={o.label} onClick={() => setF({ ...f, years: o.key })} />)}</Radios>,
  });
  out.push({
    key: "nota", title: tr("Nota mínima"), active: !!f.minRating, value: f.minRating ? tr("★ {0} o más", f.minRating) : tr("Cualquiera"),
    body: <Radios label={tr("Nota mínima")}>{RATINGS.map(r => <Opt key={r.v} on={f.minRating === r.v} label={r.v ? tr("★ {0} o más", r.v) : tr("Cualquiera")} onClick={() => setF({ ...f, minRating: r.v })} />)}</Radios>,
  });
  if (f.type !== "tv") out.push({
    key: "dura", title: tr("Duración (pelis)"), active: !!f.maxRuntime, value: RUNTIMES.find(r => r.v === f.maxRuntime)?.label ?? tr("Me da igual"),
    body: <Radios label={tr("Duración")}>{RUNTIMES.map(r => <Opt key={r.v} on={f.maxRuntime === r.v} label={r.label} onClick={() => setF({ ...f, maxRuntime: r.v })} />)}</Radios>,
  });
  return out;
}

/** La lista de apartados; uno abierto a la vez */
export function FilterList({ sections, first }: { sections: FilterSection[]; first?: string }) {
  const [openK, setOpenK] = useState<string | null>(first ?? null);
  return (
    <div>
      {sections.map(s => {
        const on = openK === s.key;
        return (
          <div key={s.key} style={{ borderBottom: "1px solid var(--line)" }}>
            <button className="tap" aria-expanded={on} onClick={() => setOpenK(on ? null : s.key)}
              style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 56, color: "var(--ink)", textAlign: "left" }}>
              <span style={{ flex: 1, font: "800 15px var(--sans)" }}>{s.title}</span>
              <span style={{ maxWidth: "55%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", font: "700 13px var(--sans)", color: s.active ? "var(--fire-2)" : "var(--mid)" }}>{s.value}</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ flexShrink: 0, color: "var(--low)", transform: `rotate(${on ? 90 : 0}deg)`, transition: "transform .2s" }}><path d="M9 5l7 7-7 7" /></svg>
            </button>
            {on && <div className="card-in">{s.body}</div>}
          </div>
        );
      })}
    </div>
  );
}

export const clearFilters = (setF: (f: Filters) => void) => setF(NO_FILTERS);

/** Botón «Filtros» con el número de filtros puestos (igual que en Buscar) */
export function FiltersButton({ n, onClick }: { n: number; onClick: () => void }) {
  return (
    <button type="button" className="tap" onClick={onClick} aria-label={n ? tr("Filtros, {0} puestos", n) : tr("Filtros")}
      style={{ position: "relative", flexShrink: 0, display: "flex", alignItems: "center", gap: 8, padding: "0 14px", minHeight: 48, borderRadius: 16, background: n ? "var(--ink)" : "var(--card)", color: n ? "var(--bg)" : "var(--ink)", border: "1px solid var(--line)", font: "800 13.5px var(--sans)" }}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
      {tr("Filtros")}{n > 0 && <span style={{ minWidth: 18, height: 18, borderRadius: 9, background: "var(--fire)", color: "#fff", font: "800 11px/18px var(--sans)", textAlign: "center", padding: "0 4px", boxSizing: "border-box" }}>{n}</span>}
    </button>
  );
}
