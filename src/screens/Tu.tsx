import { LANG, LANGS, setLang, tr, fmtDate } from "../i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { hasLogos, platforms as loadPlatforms } from "../api";
import { enablePush, disablePush, pushState, sendTestPush, type PushState } from "../lib/push";
import { keyOf, setKeep, useHype, useKeep } from "../store";
import { SeenOrReviews } from "./Usuario";
import type { MediaType, WatchedItem } from "../types";
import { Header, I, Poster, ProviderBadge } from "../components/ui";
import { install, isIOS, isStandalone } from "../notify";
import { Avatar, GENRE_NAME } from "./Social";
import { Sheet } from "../components/People";

const FLAME = "M12 2.5c2.2 4.3 6.5 6.4 6.5 11.6a6.5 6.5 0 0 1-13 0c0-3.2 1.8-5.3 3.2-6.4.1 2 1 3.3 2.3 3.6-.4-3.3.1-6.3 1-8.8z";
const MONTHS = Array.from({ length: 12 }, (_, i) => fmtDate(new Date(2026, i, 15), { month: "long" }));
const hueOf = (s: string) => [...s].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;

function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", margin: "26px 0 10px" }}>
      <h2 className="label" style={{ margin: 0 }}>{children}</h2>
      {action}
    </div>
  );
}
const box = { borderRadius: 20, background: "var(--card)", border: "1px solid var(--line)", overflow: "hidden" } as const;
const rowStyle = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, width: "100%", minHeight: 54, padding: "0 16px", borderBottom: "1px solid var(--line)", color: "var(--ink)", font: "700 14.5px var(--sans)", textAlign: "left" } as const;

function Llamas({ n }: { n?: number }) {
  if (!n) return <span className="muted" style={{ font: "700 11.5px var(--sans)" }}>{tr("Sin nota")}</span>;
  return (
    <span style={{ display: "inline-flex", gap: 1 }} aria-label={tr("{0} de 5 llamas", n)}>
      {[1, 2, 3, 4, 5].map(i => <svg key={i} width="11" height="11" viewBox="0 0 24 24" aria-hidden><path d={FLAME} fill={i <= n ? "var(--fire)" : "rgba(255,243,236,.16)"} /></svg>)}
    </span>
  );
}

export function Tu() { return <TuBase part="perfil" />; }
export function Config() { return <TuBase part="ajustes" />; }

function TuBase({ part }: { part: "perfil" | "ajustes" }) {
  const h = useHype();
  const [langOpen, setLangOpen] = useState(false);
  const { myPlatforms, platformNames, go, open, resetAll, notify, isCloud, user, cloud, accessToken, watched, publicName, deleteAccount, following, resetPassword, avatar } = h;
  const [, setLogosTick] = useState(0);
  useEffect(() => { if (myPlatforms.length && !hasLogos(myPlatforms)) loadPlatforms().then(() => setLogosTick(t => t + 1)).catch(() => {}); }, [myPlatforms]);
  const items = useMemo(() => Object.values(watched).sort((a, b) => b.at - a.at), [watched]);
  const reviews = items.filter(w => w.rating);
  const name = publicName ?? (user?.email ? user.email.split("@")[0] : tr("Tú"));
  const since = user?.created_at ? new Date(user.created_at) : null;
  const december = new Date().getMonth() === 11;
  const thisYear = items.filter(w => new Date(w.at).getFullYear() === new Date().getFullYear());

  // Gustos: géneros más vistos
  const genres = useMemo(() => {
    const m = new Map<string, number>();
    for (const w of items) for (const g of w.genres) { const n = GENRE_NAME.get(g); if (n) m.set(n, (m.get(n) ?? 0) + 1); }
    const total = [...m.values()].reduce((a, b) => a + b, 0);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n, c]) => ({ n, pct: Math.round((c / total) * 100) }));
  }, [items]);

  // Avisos
  const [push, setPush] = useState<PushState | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  useEffect(() => { pushState().then(setPush).catch(() => setPush("unsupported")); }, []);
  const togglePush = async () => {
    if (!cloud || pushBusy) return;
    setPushBusy(true);
    try {
      const next = push === "on" ? await disablePush(cloud) : await enablePush(cloud);
      setPush(next);
      if (next === "on") notify({ title: tr("Avisos activados") });
      if (next === "denied") notify({ title: tr("Avisos bloqueados"), text: tr("Actívalos en Ajustes del iPhone → Notificaciones → HYPE."), ms: 7000 });
    } catch { notify({ title: tr("No se han podido activar los avisos") }); }
    setPushBusy(false);
  };
  const testPush = async () => {
    const token = await accessToken();
    if (!token) return;
    try {
      const r = await sendTestPush(token);
      notify(r.sent ? { title: tr("Aviso enviado"), text: tr("Bloquea el móvil: llegará en unos segundos.") } : { title: tr("No hay ningún móvil con avisos") });
    } catch { notify({ title: tr("No se ha podido enviar el aviso") }); }
  };

  // Instalar
  const [canInstall, setCanInstall] = useState(install.available());
  const [help, setHelp] = useState(false);
  useEffect(() => install.subscribe(() => setCanInstall(install.available())) as () => void, []);
  const doInstall = async () => {
    if (canInstall) { if (await install.prompt()) notify({ title: tr("¡HYPE instalada!") }); }
    else setHelp(v => !v);
  };

  // Cuenta
  const [confirmOut, setConfirmOut] = useState(false);
  const [delStep, setDelStep] = useState(0);
  const doDelete = async () => {
    if (delStep < 2) { setDelStep(delStep + 1); return; }
    if (!(await deleteAccount())) { notify({ title: tr("No se ha podido borrar la cuenta") }); setDelStep(0); }
  };
  const changePassword = async () => {
    if (!user?.email) return;
    const r = await resetPassword(user.email);
    notify(r.ok ? { title: tr("Correo enviado"), text: tr("Mira tu correo {0} para cambiarla.", user.email) } : { title: tr("No se ha podido enviar el correo") });
  };
  const invite = async () => {
    const url = user ? `${location.origin}/app?amigo=${user.id}` : location.origin;
    const text = tr("{0} te invita a HYPE: guardas las series y pelis que te dan hype y te avisa cuando llegan a tus plataformas. Abre el enlace y nos seguimos.", publicName ?? "Te");
    try {
      if (navigator.share) await navigator.share({ title: "HYPE", text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); notify({ title: tr("Enlace copiado") }); }
    } catch { /* cancelado */ }
  };


  const account = isCloud && !!user;
  const stat = (n: number, label: string, onClick: () => void) => (
    <button className="tap" onClick={onClick} style={{ padding: 12, borderRadius: 16, background: "var(--card)", border: "1px solid var(--line)", textAlign: "left", color: "var(--ink)" }}>
      <span style={{ display: "block", font: "900 22px var(--display)", letterSpacing: "-.04em" }}>{n}</span>
      <span style={{ display: "block", font: "700 12px var(--sans)", color: "var(--mid)", marginTop: 2 }}>{label}</span>
    </button>
  );

  return (
    <div className="screen">
      {part === "perfil" ? (
        <header style={{ padding: "12px 20px 4px", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h1 style={{ margin: 0, font: "900 30px var(--display)", letterSpacing: "-.05em" }}>{tr("Tú")}</h1>
          <button className="tap icon-btn" onClick={() => go("config")} aria-label={tr("Ajustes")} title={tr("Ajustes")}>{GEAR}</button>
        </header>
      ) : <Header back title={tr("Ajustes")} />}
      <div className="scroll" style={{ padding: "8px 20px 28px" }}>
      {part === "perfil" && <>

        {/* Perfil */}
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Avatar name={name} hue={hueOf(name)} src={avatar} size={62} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ font: "800 20px var(--display)", letterSpacing: "-.03em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{account ? (publicName ?? tr("Sin nombre")) : tr("Sin cuenta")}</div>
            {account && !publicName && <button className="tap" onClick={() => go("perfil")} style={{ display: "block", marginTop: 4, font: "800 12.5px var(--sans)", color: "var(--fire-2)", textAlign: "left" }}>{tr("Ponte un nombre para que tus amigos te encuentren →")}</button>}
            <div className="muted" style={{ fontSize: 13, marginTop: 3 }}>{account ? (since ? tr("En HYPE desde {0} de {1}", MONTHS[since.getMonth()], since.getFullYear()) : tr("En la nube")) : tr("Todo se guarda en este móvil")}</div>
          </div>
          {account && <button className="tap" onClick={() => go("perfil")} style={{ minHeight: 40, padding: "0 14px", borderRadius: 999, border: "1px solid var(--line)", color: "var(--ink)", font: "800 12.5px var(--sans)" }}>{tr("Editar")}</button>}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginTop: 16 }}>
          {stat(items.length, tr("Vistos"), () => { setKeep("vistos:op", false); go("vistos"); })}
          {stat(reviews.length, tr("Opiniones"), () => { setKeep("vistos:op", true); go("vistos"); })}
          {stat(following.length, tr("Amigos"), () => go("amigos"))}
        </div>

        {/* Wrapped: solo en diciembre */}
        {december && thisYear.length > 0 && (
          <button className="tap" onClick={() => go("wrapped")} style={{ display: "flex", alignItems: "center", gap: 14, width: "100%", marginTop: 14, padding: 16, borderRadius: 20, background: "var(--flame-deep)", color: "#fff", textAlign: "left" }}>
            <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden><path d={FLAME} fill="#ffd23f" /></svg>
            <span style={{ flex: 1 }}>
              <span style={{ display: "block", font: "800 15px var(--display)", letterSpacing: "-.02em" }}>{tr("Tu Wrapped")} {new Date().getFullYear()}</span>
              <span style={{ display: "block", fontSize: 13, opacity: 0.9, marginTop: 2 }}>{tr("Tu año en series y pelis")}</span>
            </span>
            <span style={{ font: "800 13px var(--sans)" }}>{tr("Ver →")}</span>
          </button>
        )}

        {/* Gustos */}
        <SectionTitle>{tr("Tus gustos")}</SectionTitle>
        {genres.length > 0 && (
          <div style={{ ...box, padding: 16, display: "grid", gap: 10, marginBottom: 10 }}>
            <div style={{ font: "800 14px var(--sans)" }}>{tr("Lo que más ves")}</div>
            {genres.map(g => (
              <div key={g.n} style={{ display: "flex", alignItems: "center", gap: 10, font: "700 13px var(--sans)" }}>
                <span style={{ width: 104, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g.n}</span>
                <span style={{ flex: 1, height: 8, borderRadius: 4, background: "var(--raised)", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: `${Math.round((g.pct / genres[0].pct) * 100)}%`, background: "var(--flame)" }} /></span>
                <span className="muted" style={{ width: 36, textAlign: "right" }}>{g.pct} %</span>
              </div>
            ))}
          </div>
        )}
        {!genres.length && <div className="muted" style={{ fontSize: 13.5, lineHeight: 1.5 }}>{tr("Marca lo que ves y aquí saldrán tus géneros.")}</div>}

        {/* Lo que has visto */}
        <SectionTitle action={items.length > 0 && <button className="tap" onClick={() => { setKeep("vistos:op", false); go("vistos"); }} style={{ font: "800 13px var(--sans)", color: "var(--fire-2)" }}>{tr("Ver todo")}</button>}>
          {tr("Lo que has visto")}{items.length ? ` · ${items.length}` : ""}
        </SectionTitle>
        {items.length === 0 ? (
          <div className="muted" style={{ fontSize: 13.5, lineHeight: 1.5 }}>{tr("Cuando marques «La he visto» en una ficha, aparecerá aquí.")}</div>
        ) : (
          <div className="hrow" style={{ margin: "0 -20px" }}>
            {items.slice(0, 12).map(w => (
              <button key={keyOf(w)} className="tap" onClick={() => open({ id: w.id, type: w.type, title: w.title, year: w.year, poster: w.poster })} style={{ width: 96, flexShrink: 0, textAlign: "left", color: "var(--ink)" }}>
                <Poster m={w} width={96} />
                <span style={{ display: "block", marginTop: 6 }}><Llamas n={w.rating} /></span>
              </button>
            ))}
          </div>
        )}

        {/* Gente */}
        {account && (
          <>
            <SectionTitle>{tr("Gente")}</SectionTitle>
            <div style={box}>
              <button className="tap" onClick={() => go("amigos")} style={rowStyle}>{tr("Amigos")} <span className="muted">{following.length} →</span></button>
              <button className="tap" onClick={() => go("match")} style={rowStyle}>{tr("Tu match")} <span className="muted">→</span></button>
              <button className="tap" onClick={invite} style={{ ...rowStyle, borderBottom: 0, color: "var(--fire-2)", fontWeight: 800 }}>{tr("Invitar a tu cuadrilla")} <span>+</span></button>
            </div>
          </>
        )}

      </>}
      {part === "ajustes" && <>
        {h.cloud && h.user && <>
          <SectionTitle>{tr("Privacidad")}</SectionTitle>
          <PrivacyPicker />
        </>}
        {/* General */}
        <SectionTitle>{tr("General")}</SectionTitle>
        <div style={{ ...box, marginBottom: 10 }}>
          <button className="tap" onClick={() => setLangOpen(true)} style={{ ...rowStyle, borderBottom: 0 }}>
            <span style={{ display: "flex", alignItems: "center", gap: 10 }}><span style={{ width: 18, height: 18, display: "grid", color: "var(--flash)" }}>{GLOBE}</span>{tr("Idioma")}</span>
            <span className="muted" style={{ fontWeight: 700, fontSize: 13 }}>{LANGS.find(l => l.code === LANG)?.native} →</span>
          </button>
        </div>
        <div style={{ ...box, display: "flex", alignItems: "center", gap: 10, padding: "12px 16px" }}>
          <span style={{ flex: 1, font: "800 14px var(--sans)" }}>{tr("Tus plataformas")}</span>
          <span style={{ display: "flex", gap: 6 }}>
            {myPlatforms.length ? myPlatforms.slice(0, 5).map(id => <ProviderBadge key={id} p={{ id, name: platformNames[id] ?? "?" }} size={30} />) : <span className="muted" style={{ fontSize: 13 }}>{tr("Ninguna")}</span>}
          </span>
          <button className="tap" onClick={() => go("plataformas")} style={{ minHeight: 36, color: "var(--fire-2)", font: "800 13px var(--sans)" }}>{tr("Editar")}</button>
        </div>
        {myPlatforms.length > 0 && (
          <button className="tap" onClick={() => go("compensa")} style={{ ...box, display: "flex", alignItems: "center", gap: 12, width: "100%", marginTop: 10, padding: "12px 16px", color: "var(--ink)", textAlign: "left" }}>
            <span style={{ width: 36, height: 36, borderRadius: 12, display: "grid", placeItems: "center", background: "rgba(255,90,31,.14)", color: "var(--fire-2)", flexShrink: 0 }}><span style={{ width: 18, height: 18, display: "grid" }}>{I.euro}</span></span>
            <span style={{ flex: 1 }}><span style={{ display: "block", font: "800 14.5px var(--sans)" }}>{tr("¿Te compensa?")}</span><span className="muted" style={{ display: "block", fontSize: 12, marginTop: 2 }}>{tr("Lo que pagas frente a lo que ves")}</span></span>
            <span className="muted">→</span>
          </button>
        )}

        {/* Avisos */}
        <SectionTitle>{tr("Avisos")}</SectionTitle>
        <div style={box}>
          {!isStandalone() && (
            <div style={{ ...rowStyle, display: "block", padding: "14px 16px" }}>
              <div style={{ font: "800 14.5px var(--sans)" }}>{tr("Instala HYPE")}</div>
              <div className="muted" style={{ fontSize: 12.5, marginTop: 3 }}>{tr("Con su icono, a pantalla completa y con avisos en el móvil.")}</div>
              <button className="tap" onClick={doInstall} style={{ marginTop: 10, minHeight: 38, padding: "0 14px", borderRadius: 999, background: "var(--ink)", color: "var(--bg)", font: "800 12.5px var(--sans)" }}>{canInstall ? tr("Instalar") : tr("Cómo instalarla")}</button>
              {help && <div style={{ fontSize: 13, lineHeight: 1.5, marginTop: 10 }}>{isIOS() ? <>{tr("En Safari:")} <b>{tr("Compartir")}</b> → <b>{tr("Añadir a pantalla de inicio")}</b>{tr(". Luego ábrela desde el icono.")}</> : <>{tr("En Chrome: menú")} <b>⋮</b> → <b>{tr("Instalar aplicación")}</b>.</>}</div>}
            </div>
          )}
          {!account ? (
            <div style={{ ...rowStyle, borderBottom: 0, color: "var(--mid)", fontWeight: 600, fontSize: 13.5 }}>{tr("Revisamos tu radar cada vez que abres la app.")}</div>
          ) : push === "on" || push === "off" ? (
            <>
              <button className="tap" role="switch" aria-checked={push === "on"} onClick={togglePush} disabled={pushBusy} style={{ ...rowStyle, minHeight: 64 }}>
                <span><span style={{ display: "block" }}>{tr("Avisarme cuando llegue algo")}</span><span className="muted" style={{ display: "block", fontSize: 12, fontWeight: 600, marginTop: 2 }}>{tr("Aunque tengas la app cerrada")}</span></span>
                <span style={{ width: 46, height: 28, borderRadius: 14, padding: 3, boxSizing: "border-box", flexShrink: 0, background: push === "on" ? "var(--flame-deep)" : "var(--raised)", transition: "background .2s" }}>
                  <span style={{ display: "block", width: 22, height: 22, borderRadius: 11, background: "#fff", transform: `translateX(${push === "on" ? 18 : 0}px)`, transition: "transform .2s" }} />
                </span>
              </button>
              {push === "on" && <button className="tap" onClick={testPush} style={{ ...rowStyle, borderBottom: 0 }}>{tr("Enviar un aviso de prueba")} <span className="muted">→</span></button>}
            </>
          ) : (
            <div style={{ ...rowStyle, borderBottom: 0, display: "block", padding: "14px 16px", fontWeight: 600, fontSize: 13.5, lineHeight: 1.5, color: "var(--mid)" }}>
              {push === "needs-install" ? tr("Para recibir avisos en el iPhone, instala HYPE y ábrela desde su icono.")
                : push === "denied" ? <>{tr("Has bloqueado los avisos. Actívalos en")} <b style={{ color: "var(--ink)" }}>{tr("Ajustes del iPhone → Notificaciones → HYPE")}</b>.</>
                : push === "not-configured" ? tr("Los avisos aún no están configurados en el servidor.")
                : push === "unsupported" ? tr("Este navegador no admite avisos. En iPhone necesitas iOS 16.4 o más.")
                : tr("Comprobando…")}
            </div>
          )}
        </div>

        {/* Cuenta */}
        <SectionTitle>{account ? tr("Cuenta") : tr("Tus datos")}</SectionTitle>
        {account ? (
          <>
            <div style={box}>
              <div style={{ ...rowStyle, cursor: "default" }}>{tr("Correo")} <span className="muted" style={{ fontWeight: 600, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user?.email}</span></div>
              <button className="tap" onClick={changePassword} style={rowStyle}>{tr("Cambiar contraseña")} <span className="muted">→</span></button>
              <button className="tap" onClick={() => (confirmOut ? resetAll() : setConfirmOut(true))} style={{ ...rowStyle, borderBottom: 0, color: confirmOut ? "#ff8a98" : "var(--ink)" }}>{confirmOut ? tr("Pulsa otra vez para cerrar sesión") : tr("Cerrar sesión")}</button>
            </div>
            <button className="tap" onClick={doDelete} style={{ display: "block", textAlign: "center", width: "100%", marginTop: 12, minHeight: 44, padding: "0 16px", borderRadius: 14, border: `1px solid ${delStep ? "#ff5a6e" : "transparent"}`, color: "#ff8a98", font: "700 13px var(--sans)" }}>
              {delStep === 0 ? tr("Borrar mi cuenta") : delStep === 1 ? tr("Se borrará todo: radar, vistos, opiniones y amigos. ¿Seguro?") : tr("Pulsa otra vez para borrarla para siempre")}
            </button>
            <p className="muted" style={{ fontSize: 11.5, lineHeight: 1.5, textAlign: "center", margin: "8px 0 0" }}>{tr("Tus opiniones con llamas y tu nombre los ve la gente con cuenta. Lo que marcas como visto sin opinar solo lo ves tú.")}</p>
          </>
        ) : (
          <div style={box}>
            <button className="tap" onClick={() => (confirmOut ? resetAll() : setConfirmOut(true))} style={{ ...rowStyle, borderBottom: 0, color: "#ff8a98", justifyContent: "center" }}>{confirmOut ? tr("Pulsa otra vez para borrarlo todo") : tr("Borrar mis datos de este móvil")}</button>
          </div>
        )}

        <p className="muted" style={{ fontSize: 11.5, lineHeight: 1.5, textAlign: "center", margin: "22px 0 0" }}>
          {tr("This product uses the TMDB API but is not endorsed or certified by TMDB.")}<br />{tr("Disponibilidad en España: JustWatch · HYPE")}
        </p>
      </>}
      </div>
      {langOpen && <LangSheet onClose={() => setLangOpen(false)} />}
    </div>
  );
}

const GEAR = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>;
const GLOBE = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" /></svg>;

/** Perfil público o privado */
export function PrivacyPicker() {
  const { isPrivate, setPrivate, requests, notify, go } = useHype();
  const pick = async (p: boolean) => {
    if (p === isPrivate) return;
    const ok = await setPrivate(p);
    notify(ok ? { title: p ? tr("Tu perfil ahora es privado") : tr("Tu perfil ahora es público"), text: p ? tr("Para seguirte te tendrán que mandar una solicitud.") : tr("Las solicitudes pendientes se han aceptado.") } : { title: tr("No se ha podido cambiar"), text: tr("Falta un paso en la base de datos: privacidad.sql.") });
  };
  const opt = (p: boolean, icon: JSX.Element, t: string, sub: string) => {
    const on = isPrivate === p;
    return (
      <button className="tap" role="radio" aria-checked={on} onClick={() => pick(p)}
        style={{ display: "flex", gap: 12, padding: 14, borderRadius: 18, textAlign: "left", color: "var(--ink)", background: on ? "var(--raised)" : "var(--card)", border: on ? "2px solid var(--ink)" : "1px solid var(--line)" }}>
        <span aria-hidden style={{ width: 40, height: 40, flexShrink: 0, borderRadius: 12, display: "grid", placeItems: "center", background: on ? "var(--flame-deep)" : "var(--raised)" }}>{icon}</span>
        <span style={{ flex: 1 }}><b style={{ display: "block", font: "800 15px var(--sans)" }}>{t}</b><span className="muted" style={{ display: "block", fontSize: 12.5, lineHeight: 1.45, marginTop: 3 }}>{sub}</span></span>
        <span aria-hidden style={{ width: 24, height: 24, flexShrink: 0, borderRadius: "50%", display: "grid", placeItems: "center", background: on ? "var(--flash)" : "transparent", border: on ? 0 : "2px solid var(--line)", color: "var(--on-flash)", font: "900 12px var(--sans)" }}>{on ? "✓" : ""}</span>
      </button>
    );
  };
  return (
    <div role="radiogroup" aria-label={tr("Privacidad")} style={{ display: "grid", gap: 10, marginBottom: 10 }}>
      {opt(false, <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" /></svg>, tr("Perfil público"), tr("Cualquiera puede seguirte sin pedir permiso y ver lo que ves y tus opiniones."))}
      {opt(true, <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="10" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>, tr("Perfil privado"), tr("Para seguirte te tienen que mandar una solicitud. Solo quien aceptes ve lo que ves y tus opiniones; en las fichas, tus opiniones salen como «Alguien de HYPE»."))}
      {requests.length > 0 && (
        <button className="tap" onClick={() => go("avisos")} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", minHeight: 50, padding: "0 14px", borderRadius: 16, background: "var(--card)", border: "1px solid var(--line)", color: "var(--ink)", font: "800 14.5px var(--sans)" }}>
          {tr("Solicitudes pendientes")}<span style={{ minWidth: 24, padding: "2px 8px", borderRadius: 999, background: "var(--fire)", color: "#fff", font: "800 12px var(--sans)" }}>{requests.length}</span>
        </button>
      )}
    </div>
  );
}

/** Elegir idioma: cambia toda la app (se recarga) */
export function LangSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title={tr("Idioma")} onClose={onClose}>
      <p className="muted" style={{ fontSize: 13, margin: "0 0 14px", lineHeight: 1.45 }}>{tr("Cambia toda la app al momento. En inglés, los títulos y las sinopsis también.")}</p>
      <div role="radiogroup" aria-label={tr("Idioma")} style={{ display: "grid", gap: 10 }}>
        {LANGS.map(l => {
          const on = l.code === LANG;
          return (
            <button key={l.code} className="tap" role="radio" aria-checked={on} lang={l.code} onClick={() => (on ? onClose() : setLang(l.code))}
              style={{ display: "flex", alignItems: "center", gap: 14, padding: 14, borderRadius: 18, textAlign: "left", color: "var(--ink)", background: on ? "var(--raised)" : "var(--card)", border: on ? "2px solid var(--ink)" : "1px solid var(--line)" }}>
              <span aria-hidden style={{ width: 46, height: 46, flexShrink: 0, borderRadius: 14, display: "grid", placeItems: "center", background: on ? "var(--flame-deep)" : "var(--raised)", font: "900 15px var(--display)", textTransform: "uppercase" }}>{l.code}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", font: "800 16px var(--sans)" }}>{l.native}</span>
                <span className="muted" style={{ display: "block", fontSize: 12.5, marginTop: 2 }}>{tr(l.es)}</span>
                <span style={{ display: "block", marginTop: 6, font: "800 13px var(--display)", letterSpacing: "-.02em", color: "var(--mid)" }}>«{l.sample}»</span>
              </span>
              <span aria-hidden style={{ width: 26, height: 26, flexShrink: 0, borderRadius: "50%", display: "grid", placeItems: "center", background: on ? "var(--flash)" : "transparent", border: on ? 0 : "2px solid var(--line)", color: "var(--on-flash)", font: "900 13px var(--sans)" }}>{on ? "✓" : ""}</span>
            </button>
          );
        })}
      </div>
      <p className="muted" style={{ fontSize: 12, textAlign: "center", margin: "16px 0 0" }}>{tr("La primera vez, HYPE usa el idioma de tu móvil.")}</p>
    </Sheet>
  );
}

// ─── Lo que has visto ────────────────────────────────────────────────────────

export function Vistos() {
  const { watched, open } = useHype();
  const [tab, setTab] = useKeep<"todo" | MediaType>("vistos:tab", "todo");
  const [op] = useKeep("vistos:op", false);
  const [best, setBest] = useState(false);
  const all = useMemo(() => Object.values(watched), [watched]);
  const list = all.filter(w => tab === "todo" || w.type === tab).sort((a, b) => (best ? (b.rating ?? 0) - (a.rating ?? 0) || b.at - a.at : b.at - a.at));
  const groups: { label: string; items: WatchedItem[] }[] = [];
  if (best) groups.push({ label: tr("Por nota"), items: list });
  else for (const w of list) {
    const d = new Date(w.at), label = `${MONTHS[d.getMonth()]} ${d.getFullYear() === new Date().getFullYear() ? "" : d.getFullYear()}`.trim();
    const g = groups[groups.length - 1];
    if (g && g.label === label) g.items.push(w); else groups.push({ label, items: [w] });
  }
  const count = (k: "todo" | MediaType) => all.filter(w => k === "todo" || w.type === k).length;

  return (
    <div className="screen">
      <header style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 20px 6px", flexShrink: 0 }}>
        <BackBtn />
        <h1 style={{ margin: 0, font: "800 22px var(--display)", letterSpacing: "-.04em" }}>{op ? tr("Tus opiniones") : tr("Lo que has visto")}</h1>
      </header>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 20px 12px", flexShrink: 0 }}>
        <div role="group" aria-label={tr("Filtrar")} style={{ display: "flex", gap: 6 }}>
          {([["todo", tr("Todo")], ["tv", tr("Series")], ["movie", tr("Pelis")]] as const).map(([k, l]) => (
            <button key={k} className={`tap chip${tab === k ? " on" : ""}`} aria-pressed={tab === k} onClick={() => setTab(k)} style={{ padding: "7px 11px", fontSize: 12.5 }}>{l} {count(k)}</button>
          ))}
        </div>
        <button className="tap" onClick={() => setBest(b => !b)} style={{ minHeight: 38, color: "var(--fire-2)", font: "800 12.5px var(--sans)", whiteSpace: "nowrap" }}>{best ? tr("Mejor nota") : tr("Más recientes")} ▾</button>
      </div>
      <div className="scroll" style={{ paddingBottom: 20 }}>
        {op ? <div className="pad"><SeenOrReviews items={[...list].sort((a, b) => b.at - a.at)} mode="opiniones" /></div> : list.length === 0 ? (
          <div className="pad muted" style={{ fontSize: 14, lineHeight: 1.5, paddingTop: 20 }}>{tr("Aún no has marcado nada como visto. En cada ficha tienes el botón «¿La has visto? Márcala».")}</div>
        ) : groups.map(g => (
          <section key={g.label} style={{ marginBottom: 18 }}>
            <h2 className="label pad" style={{ margin: "0 0 10px", textTransform: "uppercase" }}>{g.label}</h2>
            <div className="grid">
              {g.items.map(w => (
                <button key={keyOf(w)} className="tap" onClick={() => open({ id: w.id, type: w.type, title: w.title, year: w.year, poster: w.poster })} style={{ minWidth: 0, textAlign: "left", color: "var(--ink)" }}>
                  <Poster m={w} />
                  <span style={{ display: "block", marginTop: 6 }}><Llamas n={w.rating} /></span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function BackBtn() {
  const { back } = useHype();
  return <button className="tap icon-btn" onClick={back} aria-label={tr("Volver")} style={{ border: 0, marginLeft: -8 }}>{I.back}</button>;
}

// ─── Editar perfil: nombre y foto ───────────────────────────────────────────

/** Recorta la foto en cuadrado y la deja pequeña (unos 20 KB) */
async function squarePhoto(file: File, size = 320): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const cv = document.createElement("canvas");
    cv.width = cv.height = size;
    const c = cv.getContext("2d")!;
    c.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    let q = 0.82, out = cv.toDataURL("image/jpeg", q);
    while (out.length > 140000 && q > 0.4) { q -= 0.12; out = cv.toDataURL("image/jpeg", q); }
    return out;
  } finally { URL.revokeObjectURL(url); }
}

export function Perfil() {
  const { publicName, avatar, setPublicName, notify, back, user } = useHype();
  const [name, setName] = useState(publicName ?? "");
  const [photo, setPhoto] = useState<string | null>(avatar);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const ok = name.trim().length >= 2 && name.trim().length <= 30;
  const changed = name.trim() !== (publicName ?? "") || photo !== avatar;

  const pick = async (f?: File) => {
    if (!f) return;
    try { setPhoto(await squarePhoto(f)); } catch { notify({ title: tr("No se ha podido abrir la foto"), text: tr("Prueba con otra.") }); }
  };
  const save = async () => {
    if (!ok || busy) return;
    setBusy(true);
    const r = await setPublicName(name, photo !== avatar ? photo : undefined);
    setBusy(false);
    if (r === "taken") notify({ title: tr("Ese nombre ya está cogido"), text: tr("Ya hay alguien que se llama «{0}». Prueba con otro.", name.trim()), ms: 6000 });
    else if (r === "noavatar") notify({ title: tr("Nombre guardado"), text: tr("La foto no: falta un paso en la base de datos (perfil-y-capitulos.sql)."), ms: 7000 });
    else if (typeof r === "object") notify({ title: tr("No se ha podido guardar el nombre"), text: r.error, ms: 9000 });
    else { notify({ title: tr("Perfil guardado") }); back(); }
  };
  const shown = name.trim() || (user?.email?.split("@")[0] ?? "?");

  return (
    <div className="screen">
      <Header back title={tr("Editar perfil")} />
      <div className="scroll" style={{ padding: "6px 20px 28px" }}>
        <div style={{ display: "grid", justifyItems: "center", gap: 12 }}>
          <button className="tap" onClick={() => file.current?.click()} aria-label={tr("Cambiar foto")} style={{ position: "relative", borderRadius: "50%" }}>
            <Avatar name={shown} hue={hueOf(shown)} src={photo} size={112} />
            <span style={{ position: "absolute", right: 2, bottom: 2, width: 34, height: 34, borderRadius: "50%", background: "var(--flame-deep)", border: "3px solid var(--bg)", display: "grid", placeItems: "center", color: "#fff" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
            </span>
          </button>
          <div style={{ display: "flex", gap: 18 }}>
            <button className="tap" onClick={() => file.current?.click()} style={{ minHeight: 40, font: "800 14px var(--sans)", color: "var(--fire-2)" }}>{photo ? tr("Cambiar foto") : tr("Añadir foto")}</button>
            {photo && <button className="tap" onClick={() => setPhoto(null)} style={{ minHeight: 40, font: "800 14px var(--sans)", color: "var(--low)" }}>{tr("Quitar foto")}</button>}
          </div>
          <input ref={file} type="file" accept="image/*" hidden onChange={e => { pick(e.target.files?.[0]); e.target.value = ""; }} />
        </div>

        <label style={{ display: "block", marginTop: 22 }}>
          <span className="label" style={{ display: "block", marginBottom: 8 }}>{tr("Tu nombre en HYPE")}</span>
          <input value={name} onChange={e => setName(e.target.value)} maxLength={30} placeholder={tr("Ej.: Anne")} autoComplete="nickname"
            style={{ width: "100%", boxSizing: "border-box", padding: "14px 15px", borderRadius: 14, background: "var(--card)", border: "1px solid var(--line)", color: "var(--ink)", fontSize: 16, outline: "none" }} />
        </label>
        <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.5, margin: "8px 0 0" }}>{tr("Tu nombre y tu foto los ve la gente que lee tus opiniones y tus amigos.")}</p>

        <button className="tap btn primary" onClick={save} disabled={!ok || busy || !changed} style={{ marginTop: 22, opacity: ok && changed ? 1 : 0.55 }}>{busy ? tr("Guardando…") : tr("GUARDAR")}</button>
      </div>
    </div>
  );
}
