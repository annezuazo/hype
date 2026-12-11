import { LOCALE, tr, fmtDate } from "../i18n";
import { useEffect, useMemo, useState } from "react";
import { whereToWatch } from "../api";
import { keyOf, useHype } from "../store";
import type { Provider } from "../types";
import { Header, ProviderBadge } from "../components/ui";

const eur = (n: number) => n.toLocaleString(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
const MONTH = fmtDate(new Date(), { month: "long" });

/** ¿Qué plataforma te compensa? Lo que pagas frente a lo que ves en cada una este mes */
export function Compensa() {
  const { myPlatforms, platformNames, prices, setPrices, watched, radar, avail, go } = useHype();
  const [where, setWhere] = useState<Record<string, Provider[]> | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState("");

  const now = new Date();
  const thisMonth = useMemo(() => Object.values(watched).filter(w => { const d = new Date(w.at); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); }), [watched]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const need = [...thisMonth, ...radar.filter(r => !avail[keyOf(r)])].slice(0, 40);
    Promise.all(need.map(m => whereToWatch(m.type, m.id).then(w => [keyOf(m), w.stream] as const).catch(() => [keyOf(m), [] as Provider[]] as const)))
      .then(r => setWhere(Object.fromEntries(r)));
  }, [thisMonth, radar]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = myPlatforms.map(id => {
    const on = (k: string) => (where?.[k] ?? avail[k] ?? []).some(p => p.id === id);
    const seen = thisMonth.filter(w => on(keyOf(w)));
    const coming = radar.filter(r => on(keyOf(r)));
    const price = prices[id];
    const per = price && seen.length ? price / seen.length : undefined;
    const verdict: "si" | "bien" | "poco" | "pausa" | null = !price ? null : seen.length === 0 ? "pausa" : per! <= 3 ? "si" : per! <= 6 ? "bien" : "poco";
    return { id, name: platformNames[id] ?? tr("Plataforma"), price, seen, coming, per, verdict };
  });
  const total = rows.reduce((a, r) => a + (r.price ?? 0), 0);
  const priced = rows.filter(r => r.price).length;
  const pause = rows.filter(r => r.verdict === "pausa" && !r.coming.length).sort((a, b) => (b.price ?? 0) - (a.price ?? 0))[0]
    ?? rows.filter(r => r.verdict === "poco").sort((a, b) => (b.per ?? 0) - (a.per ?? 0))[0];

  const savePrice = (id: number) => {
    const n = Number(draft.replace(",", "."));
    const next = { ...prices };
    if (n > 0 && n < 200) next[id] = Math.round(n * 100) / 100; else delete next[id];
    setPrices(next); setEditing(null);
  };

  const TAG = { si: [tr("Te compensa"), "var(--flash)", "var(--on-flash)"], bien: [tr("Bien"), "rgba(255,243,236,.14)", "var(--ink)"], poco: [tr("Te sale cara"), "rgba(255,90,110,.18)", "#ff8a98"], pausa: [tr("Podrías pausarla"), "rgba(255,90,110,.18)", "#ff8a98"] } as const;

  return (
    <div className="screen">
      <Header back title={tr("¿Te compensa?")} />
      <div className="scroll" style={{ padding: "0 20px 24px" }}>
        {!myPlatforms.length ? (
          <div className="muted" style={{ textAlign: "center", padding: 40 }}>{tr("Primero dinos qué plataformas tienes.")}<br /><button className="tap" onClick={() => go("plataformas")} style={{ marginTop: 12, minHeight: 40, color: "var(--fire-2)", font: "800 14px var(--sans)" }}>{tr("Elegir plataformas")}</button></div>
        ) : (
          <>
            <div style={{ padding: 18, borderRadius: 22, background: "linear-gradient(140deg, rgba(255,90,31,.28), rgba(255,90,31,.06))", border: "1px solid rgba(255,90,31,.35)" }}>
              <div className="label" style={{ color: "var(--mid)" }}>{tr("Pagas al mes")}</div>
              <div style={{ font: "900 36px var(--display)", letterSpacing: "-.05em", marginTop: 4 }}>{priced ? eur(total) : "—"}</div>
              <div className="muted" style={{ fontSize: 13 }}>{priced ? tr("en {0} plataforma{1}", priced, priced === 1 ? "" : "s") : tr("Pon lo que pagas en cada plataforma y hacemos las cuentas.")}</div>
              {pause?.price && <div style={{ marginTop: 12, padding: "10px 12px", borderRadius: 14, background: "rgba(18,12,10,.35)", font: "700 13.5px/1.4 var(--sans)" }}>{tr("Si pausas")} {pause.name} {tr("este mes, te ahorras")} {eur(pause.price)}.</div>}
            </div>

            <div style={{ display: "grid", gap: 10, marginTop: 16 }}>
              {rows.map(r => {
                const tag = r.verdict ? TAG[r.verdict] : null;
                return (
                  <div key={r.id} style={{ padding: 16, borderRadius: 20, background: "var(--card)", border: "1px solid var(--line)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <ProviderBadge p={{ id: r.id, name: r.name }} size={40} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ font: "800 15px var(--sans)" }}>{r.name}</div>
                        {editing === r.id ? (
                          <form onSubmit={e => { e.preventDefault(); savePrice(r.id); }} style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                            <input autoFocus inputMode="decimal" value={draft} onChange={e => setDraft(e.target.value)} onBlur={() => savePrice(r.id)} placeholder="12,99" aria-label={tr("Precio al mes de {0}", r.name)}
                              style={{ width: 80, padding: "6px 8px", borderRadius: 8, background: "var(--bg)", border: "1px solid var(--line)", color: "var(--ink)", fontSize: 16, outline: "none" }} />
                            <span className="muted" style={{ fontSize: 13 }}>{tr("€ al mes")}</span>
                          </form>
                        ) : (
                          <button className="tap" onClick={() => { setEditing(r.id); setDraft(r.price ? String(r.price).replace(".", ",") : ""); }} style={{ marginTop: 2, minHeight: 28, font: "700 13px var(--sans)", color: r.price ? "var(--mid)" : "var(--fire-2)" }}>
                            {r.price ? tr("{0} al mes · cambiar", eur(r.price)) : tr("+ Poner lo que pagas")}
                          </button>
                        )}
                      </div>
                      {tag && <span style={{ padding: "5px 9px", borderRadius: 8, font: "800 11px var(--sans)", whiteSpace: "nowrap", background: tag[1], color: tag[2] }}>{tag[0]}</span>}
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12, font: "700 13px var(--sans)" }}>
                      <span>{where === null ? tr("Contando…") : tr("{0} título{1} en {2}", r.seen.length, r.seen.length === 1 ? "" : "s", MONTH)}</span>
                      {r.per !== undefined && <span className="muted">{eur(r.per)} {tr("por título")}</span>}
                    </div>
                    <div className="muted" style={{ fontSize: 12.5, lineHeight: 1.45, marginTop: 6 }}>
                      {r.coming.length ? tr("Tienes {0} cosa{1} del radar que {2} aquí.", r.coming.length, r.coming.length === 1 ? "" : "s", r.coming.length === 1 ? tr("está") : tr("están")) : tr("Nada de tu radar está aquí ahora.")}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="muted" style={{ fontSize: 12, lineHeight: 1.5, textAlign: "center", margin: "18px 0 0" }}>{tr("Los precios los pones tú y solo se guardan en este móvil. Contamos lo que has marcado como visto este mes en cada plataforma.")}</p>
          </>
        )}
      </div>
    </div>
  );
}
