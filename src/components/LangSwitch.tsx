import { LANG, LANGS, setLang, tr } from "../i18n";

/** ES · EU · EN pequeñito (bienvenida y login del ordenador) */
export function LangSwitch({ style }: { style?: React.CSSProperties }) {
  return (
    <div role="radiogroup" aria-label={tr("Idioma")} style={{ display: "flex", gap: 2, padding: 3, borderRadius: 999, background: "rgba(18,12,10,.6)", border: "1px solid var(--line)", backdropFilter: "blur(8px)", ...style }}>
      {LANGS.map(l => (
        <button key={l.code} className="tap" role="radio" aria-checked={l.code === LANG} aria-label={l.native} lang={l.code} onClick={() => l.code !== LANG && setLang(l.code)}
          style={{ minWidth: 38, minHeight: 32, padding: "0 10px", borderRadius: 999, font: "800 12px var(--sans)", textTransform: "uppercase", background: l.code === LANG ? "var(--ink)" : "transparent", color: l.code === LANG ? "var(--bg)" : "var(--ink)" }}>{l.code}</button>
      ))}
    </div>
  );
}
