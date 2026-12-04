import { useEffect, useState } from "react";
import { platforms } from "../api";
import { useHype } from "../store";
import type { Provider } from "../types";
import { DemoNote, Embers, I, Logo, ProviderBadge } from "../components/ui";

export function Bienvenida() {
  const { go } = useHype();
  return (
    <div className="screen" style={{ padding: "0 26px", overflow: "hidden" }}>
      <Embers />
      {/* Resplandor de hoguera desde abajo */}
      <div aria-hidden style={{ position: "absolute", left: "-20%", right: "-20%", bottom: "-30%", height: "70%", background: "radial-gradient(closest-side, rgba(255,90,31,.32), rgba(255,61,110,.12) 55%, transparent)", pointerEvents: "none" }} />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center", position: "relative", paddingBottom: 40 }}>
        <Logo size={78} ignite />
        <p className="a-glow" style={{ animationDelay: "2s", font: "700 24px/1.2 var(--display)", letterSpacing: "-.03em", margin: "30px 0 0", maxWidth: 290, textWrap: "balance" }}>
          Que no se te escape ni un estreno<span style={{ color: "var(--fire)" }}>.</span>
        </p>
      </div>
      <div className="a-glow" style={{ animationDelay: "2.5s", paddingBottom: "calc(30px + env(safe-area-inset-bottom))", position: "relative" }}>
        <button className="tap btn primary" onClick={() => go("plataformas")} style={{ padding: 19 }}>EMPEZAR</button>
        <div className="muted" style={{ textAlign: "center", font: "500 12px var(--sans)", marginTop: 12 }}>Gratis · Sin anuncios</div>
      </div>
    </div>
  );
}

export function Plataformas() {
  const { onboarded, myPlatforms, finishOnboarding, back, setMyPlatforms, setPlatformNames, notify } = useHype();
  const [list, setList] = useState<Provider[] | null>(null);
  const [sel, setSel] = useState<number[]>(myPlatforms);
  const [all, setAll] = useState(false);

  useEffect(() => { platforms().then(setList).catch(() => setList([])); }, []);

  const toggle = (id: number) => setSel(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));
  const names = Object.fromEntries((list ?? []).filter(p => sel.includes(p.id)).map(p => [p.id, p.name]));
  const shown = (list ?? []).slice(0, all ? 40 : 12);

  const save = () => {
    if (onboarded) {
      setMyPlatforms(sel);
      setPlatformNames(n => ({ ...n, ...names }));
      notify({ title: "Guardado", text: "Tus plataformas están al día." });
      back();
    } else {
      finishOnboarding(sel, names);
    }
  };

  return (
    <div className="screen">
      <div style={{ padding: "16px 20px 6px", flexShrink: 0 }}>
        {onboarded && <button className="tap icon-btn" onClick={back} aria-label="Volver" style={{ border: 0, marginLeft: -10, marginBottom: 6 }}>{I.back}</button>}
        {!onboarded && <div className="label" style={{ marginBottom: 10 }}>Paso 1 de 1</div>}
        <h1 className="h1" style={{ fontSize: 28 }}>¿Qué plataformas tienes?</h1>
        <p className="muted" style={{ margin: "10px 0 0", fontSize: 14 }}>Así te decimos qué puedes ver ya y te avisamos cuando algo de tu radar llegue a ellas.</p>
      </div>
      <DemoNote />
      <div className="scroll" style={{ padding: "12px 20px 10px" }}>
        {!list ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 10 }}>
            {Array.from({ length: 9 }).map((_, i) => <div key={i} className="skel" style={{ height: 96 }} />)}
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 10 }}>
            {shown.map((p, i) => {
              const on = sel.includes(p.id);
              return (
                <button key={p.id} className="tap a-rise" aria-pressed={on} onClick={() => toggle(p.id)}
                  style={{ animationDelay: `${i * 0.03}s`, position: "relative", display: "grid", justifyItems: "center", gap: 8, padding: "14px 6px 12px", borderRadius: 16, border: `1.5px solid ${on ? "var(--fire)" : "var(--line)"}`, background: on ? "rgba(255,90,31,.14)" : "var(--card)", transition: "border-color .15s, background .15s" }}>
                  <ProviderBadge p={p} size={44} />
                  <span style={{ font: "700 11.5px/1.2 var(--sans)", textAlign: "center" }}>{p.name}</span>
                  {on && <span style={{ position: "absolute", top: 6, right: 6, width: 20, height: 20, borderRadius: "50%", background: "var(--fire)", display: "grid", placeItems: "center" }}><span style={{ width: 12, height: 12, display: "grid", color: "#fff" }}>{I.check}</span></span>}
                </button>
              );
            })}
          </div>
        )}
        {list && list.length > 12 && !all && (
          <button className="tap" onClick={() => setAll(true)} style={{ display: "block", margin: "14px auto 0", font: "700 13px var(--sans)", color: "var(--fire-2)" }}>Ver más plataformas</button>
        )}
      </div>
      <div style={{ padding: "12px 20px calc(22px + env(safe-area-inset-bottom))", flexShrink: 0 }}>
        <button className="tap btn primary" onClick={save} disabled={!onboarded && sel.length === 0}>
          {sel.length === 0 ? "Elige al menos una" : onboarded ? "GUARDAR" : `CONTINUAR · ${sel.length} plataforma${sel.length === 1 ? "" : "s"}`}
        </button>
        {!onboarded && (
          <button className="tap" onClick={() => finishOnboarding([], {})} style={{ display: "block", margin: "12px auto 0", font: "600 13px var(--sans)", color: "var(--low)" }}>No tengo ninguna, solo quiero buscar</button>
        )}
      </div>
    </div>
  );
}
