import { useEffect, useState } from "react";
import { platforms } from "../api";
import { useHype } from "../store";
import type { Provider } from "../types";
import { DemoNote, Embers, I, Logo, ProviderBadge } from "../components/ui";

export function Bienvenida() {
  const { go, isCloud } = useHype();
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
        <button className="tap btn primary" onClick={() => go(isCloud ? "cuenta" : "plataformas")} style={{ padding: 19 }}>EMPEZAR</button>
        <div className="muted" style={{ textAlign: "center", font: "500 12px var(--sans)", marginTop: 12 }}>Gratis · Sin anuncios</div>
      </div>
    </div>
  );
}

export function Plataformas() {
  const { onboarded, myPlatforms, finishOnboarding, back, setMyPlatforms, setPlatformNames, platformNames, saveProfile, notify } = useHype();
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
      saveProfile(sel, { ...platformNames, ...names });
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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Crear cuenta o entrar (solo cuando hay cuentas reales) */
export function Cuenta() {
  const { back, signUp, signIn, resetPassword } = useHype();
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const signup = mode === "signup";
  const emailOk = EMAIL_RE.test(email.trim());
  const passOk = signup ? password.length >= 8 && /\d/.test(password) : password.length > 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true); setError(null); setInfo(null);
    if (!emailOk || !passOk || busy) return;
    setBusy(true);
    const r = signup ? await signUp(email.trim(), password, name) : await signIn(email.trim(), password);
    setBusy(false);
    if (!r.ok) setError(r.message ?? "Algo ha fallado.");
    else if (r.needsConfirm) { setInfo(`Te hemos enviado un correo a ${email.trim()}. Pulsa el enlace para confirmar tu cuenta y entrarás directamente.`); setPassword(""); }
    // Si todo va bien, la app cambia de pantalla sola al detectar la sesión
  };

  const forgot = async () => {
    setError(null); setInfo(null);
    if (!emailOk) { setTried(true); setError("Escribe tu correo y vuelve a pulsar."); return; }
    const r = await resetPassword(email.trim());
    if (r.ok) setInfo(`Te hemos enviado un correo a ${email.trim()} para entrar y cambiar la contraseña.`);
    else setError(r.message ?? "No se ha podido enviar el correo.");
  };

  const field = (bad: boolean) => ({ display: "flex", alignItems: "center", gap: 10, padding: "14px 15px", borderRadius: 14, background: "var(--card)", border: `1px solid ${bad ? "var(--fire)" : "var(--line)"}` });
  const input = { flex: 1, minWidth: 0, background: "transparent", border: 0, outline: "none", fontSize: 16, color: "var(--ink)" } as const;
  const msg = (text: string, bad: boolean) => (
    <div role={bad ? "alert" : "status"} style={{ padding: "12px 14px", borderRadius: 14, fontSize: 13.5, lineHeight: 1.45, background: bad ? "rgba(255,90,31,.12)" : "var(--card)", border: `1px solid ${bad ? "rgba(255,90,31,.5)" : "var(--line)"}` }}>{text}</div>
  );

  return (
    <div className="screen">
      <div className="scroll" style={{ padding: "8px 22px 24px" }}>
        <button className="tap icon-btn" onClick={back} aria-label="Volver" style={{ border: 0, marginLeft: -10 }}>{I.back}</button>
        <div style={{ marginTop: 18 }}><Logo size={34} /></div>
        <h1 className="h1" style={{ fontSize: 32, marginTop: 22 }}>{signup ? "Crea tu cuenta" : "Hola de nuevo"}</h1>
        <p className="muted" style={{ fontSize: 14, margin: "10px 0 0" }}>{signup ? "Así tu radar te sigue a cualquier móvil y podemos avisarte cuando llegue algo." : "Entra y sigue donde lo dejaste."}</p>
        <form onSubmit={submit} noValidate style={{ display: "grid", gap: 14, marginTop: 26 }}>
          {signup && (
            <label>
              <div className="label" style={{ marginBottom: 8 }}>Tu nombre</div>
              <div style={field(false)}>
                <input autoComplete="nickname" placeholder="Así te encontrarán tus amigos" value={name} maxLength={30} onChange={e => setName(e.target.value)} style={input} />
              </div>
            </label>
          )}
          <label>
            <div className="label" style={{ marginBottom: 8 }}>Correo</div>
            <div style={field(tried && !emailOk)}>
              <input type="email" inputMode="email" autoComplete="email" placeholder="hola@correo.com" value={email} onChange={e => setEmail(e.target.value)} style={input} />
            </div>
          </label>
          <label>
            <div className="label" style={{ marginBottom: 8 }}>Contraseña</div>
            <div style={field(tried && !passOk)}>
              <input type={show ? "text" : "password"} autoComplete={signup ? "new-password" : "current-password"} placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} style={input} />
              <button type="button" className="tap" onClick={() => setShow(v => !v)} style={{ font: "700 12px var(--sans)", color: "var(--low)" }}>{show ? "Ocultar" : "Ver"}</button>
            </div>
            {signup
              ? <div style={{ fontSize: 12, marginTop: 7, color: tried && !passOk ? "var(--fire-2)" : "var(--low)" }}>{password.length >= 8 ? "✓" : "·"} 8 caracteres o más &nbsp; {/\d/.test(password) ? "✓" : "·"} un número</div>
              : <button type="button" className="tap" onClick={forgot} style={{ marginTop: 8, fontSize: 12.5, color: "var(--low)", textDecoration: "underline" }}>¿Has olvidado la contraseña?</button>}
          </label>
          {error && msg(error, true)}
          {info && msg(info, false)}
          <button type="submit" className="tap btn primary" disabled={busy} style={{ marginTop: 6, opacity: emailOk && passOk && !busy ? 1 : 0.6 }}>
            {busy ? "Un momento…" : signup ? "CREAR CUENTA" : "ENTRAR"}
          </button>
        </form>
        <div style={{ textAlign: "center", marginTop: 22, fontSize: 13, color: "var(--mid)" }}>
          {signup ? "¿Ya tienes cuenta? " : "¿Aún no tienes cuenta? "}
          <button className="tap" onClick={() => { setMode(signup ? "login" : "signup"); setTried(false); setError(null); setInfo(null); }} style={{ color: "var(--fire-2)", fontWeight: 800 }}>
            {signup ? "Entra" : "Créala"}
          </button>
        </div>
      </div>
    </div>
  );
}
