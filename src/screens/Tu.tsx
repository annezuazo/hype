import { useEffect, useMemo, useRef, useState } from "react";
import { hasLogos, platforms as loadPlatforms } from "../api";
import { enablePush, disablePush, pushState, sendTestPush, type PushState } from "../lib/push";
import { keyOf, useHype } from "../store";
import type { MediaType, WatchedItem } from "../types";
import { Header, I, Poster, ProviderBadge } from "../components/ui";
import { install, isIOS, isStandalone } from "../notify";
import { Avatar, GENRE_NAME } from "./Social";

const FLAME = "M12 2.5c2.2 4.3 6.5 6.4 6.5 11.6a6.5 6.5 0 0 1-13 0c0-3.2 1.8-5.3 3.2-6.4.1 2 1 3.3 2.3 3.6-.4-3.3.1-6.3 1-8.8z";
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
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
  if (!n) return <span className="muted" style={{ font: "700 11.5px var(--sans)" }}>Sin nota</span>;
  return (
    <span style={{ display: "inline-flex", gap: 1 }} aria-label={`${n} de 5 llamas`}>
      {[1, 2, 3, 4, 5].map(i => <svg key={i} width="11" height="11" viewBox="0 0 24 24" aria-hidden><path d={FLAME} fill={i <= n ? "var(--fire)" : "rgba(255,243,236,.16)"} /></svg>)}
    </span>
  );
}

export function Tu() {
  const h = useHype();
  const { myPlatforms, platformNames, go, open, resetAll, notify, isCloud, user, cloud, accessToken, watched, publicName, deleteAccount, following, resetPassword, avatar, removeOpinion } = h;
  const [, setLogosTick] = useState(0);
  useEffect(() => { if (myPlatforms.length && !hasLogos(myPlatforms)) loadPlatforms().then(() => setLogosTick(t => t + 1)).catch(() => {}); }, [myPlatforms]);
  const [delKey, setDelKey] = useState<string | null>(null);
  const items = useMemo(() => Object.values(watched).sort((a, b) => b.at - a.at), [watched]);
  const reviews = items.filter(w => w.rating);
  const name = publicName ?? (user?.email ? user.email.split("@")[0] : "Tú");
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
      if (next === "on") notify({ title: "Avisos activados" });
      if (next === "denied") notify({ title: "Avisos bloqueados", text: "Actívalos en Ajustes del iPhone → Notificaciones → HYPE.", ms: 7000 });
    } catch { notify({ title: "No se han podido activar los avisos" }); }
    setPushBusy(false);
  };
  const testPush = async () => {
    const token = await accessToken();
    if (!token) return;
    try {
      const r = await sendTestPush(token);
      notify(r.sent ? { title: "Aviso enviado", text: "Bloquea el móvil: llegará en unos segundos." } : { title: "No hay ningún móvil con avisos" });
    } catch { notify({ title: "No se ha podido enviar el aviso" }); }
  };

  // Instalar
  const [canInstall, setCanInstall] = useState(install.available());
  const [help, setHelp] = useState(false);
  useEffect(() => install.subscribe(() => setCanInstall(install.available())) as () => void, []);
  const doInstall = async () => {
    if (canInstall) { if (await install.prompt()) notify({ title: "¡HYPE instalada!" }); }
    else setHelp(v => !v);
  };

  // Cuenta
  const [confirmOut, setConfirmOut] = useState(false);
  const [delStep, setDelStep] = useState(0);
  const doDelete = async () => {
    if (delStep < 2) { setDelStep(delStep + 1); return; }
    if (!(await deleteAccount())) { notify({ title: "No se ha podido borrar la cuenta" }); setDelStep(0); }
  };
  const changePassword = async () => {
    if (!user?.email) return;
    const r = await resetPassword(user.email);
    notify(r.ok ? { title: "Correo enviado", text: `Mira tu correo ${user.email} para cambiarla.` } : { title: "No se ha podido enviar el correo" });
  };
  const invite = async () => {
    const text = "Te invito a HYPE: guardas las series y pelis que te dan hype y te avisa cuando llegan a tus plataformas.";
    try {
      if (navigator.share) await navigator.share({ title: "HYPE", text, url: location.origin });
      else { await navigator.clipboard.writeText(`${text} ${location.origin}`); notify({ title: "Enlace copiado" }); }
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
      <header style={{ padding: "12px 20px 4px", flexShrink: 0 }}>
        <h1 style={{ margin: 0, font: "900 30px var(--display)", letterSpacing: "-.05em" }}>Tú</h1>
      </header>
      <div className="scroll" style={{ padding: "8px 20px 28px" }}>

        {/* Perfil */}
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Avatar name={name} hue={hueOf(name)} src={avatar} size={62} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ font: "800 20px var(--display)", letterSpacing: "-.03em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{account ? name : "Sin cuenta"}</div>
            <div className="muted" style={{ fontSize: 13, marginTop: 3 }}>{account ? (since ? `En HYPE desde ${MONTHS[since.getMonth()]} de ${since.getFullYear()}` : "En la nube") : "Todo se guarda en este móvil"}</div>
          </div>
          {account && <button className="tap" onClick={() => go("perfil")} style={{ minHeight: 40, padding: "0 14px", borderRadius: 999, border: "1px solid var(--line)", color: "var(--ink)", font: "800 12.5px var(--sans)" }}>Editar</button>}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginTop: 16 }}>
          {stat(items.length, "Vistos", () => go("vistos"))}
          {stat(reviews.length, "Opiniones", () => go("vistos"))}
          {stat(following.length, "Amigos", () => go("amigos"))}
        </div>

        {/* Wrapped: solo en diciembre */}
        {december && thisYear.length > 0 && (
          <button className="tap" onClick={() => go("wrapped")} style={{ display: "flex", alignItems: "center", gap: 14, width: "100%", marginTop: 14, padding: 16, borderRadius: 20, background: "var(--flame-deep)", color: "#fff", textAlign: "left" }}>
            <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden><path d={FLAME} fill="#ffd23f" /></svg>
            <span style={{ flex: 1 }}>
              <span style={{ display: "block", font: "800 15px var(--display)", letterSpacing: "-.02em" }}>Tu Wrapped {new Date().getFullYear()}</span>
              <span style={{ display: "block", fontSize: 13, opacity: 0.9, marginTop: 2 }}>Tu año en series y pelis</span>
            </span>
            <span style={{ font: "800 13px var(--sans)" }}>Ver →</span>
          </button>
        )}

        {/* Gustos */}
        <SectionTitle>Tus gustos</SectionTitle>
        {genres.length > 0 && (
          <div style={{ ...box, padding: 16, display: "grid", gap: 10, marginBottom: 10 }}>
            <div style={{ font: "800 14px var(--sans)" }}>Lo que más ves</div>
            {genres.map(g => (
              <div key={g.n} style={{ display: "flex", alignItems: "center", gap: 10, font: "700 13px var(--sans)" }}>
                <span style={{ width: 104, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g.n}</span>
                <span style={{ flex: 1, height: 8, borderRadius: 4, background: "var(--raised)", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: `${Math.round((g.pct / genres[0].pct) * 100)}%`, background: "var(--flame)" }} /></span>
                <span className="muted" style={{ width: 36, textAlign: "right" }}>{g.pct} %</span>
              </div>
            ))}
          </div>
        )}
        <div style={{ ...box, display: "flex", alignItems: "center", gap: 10, padding: "12px 16px" }}>
          <span style={{ flex: 1, font: "800 14px var(--sans)" }}>Tus plataformas</span>
          <span style={{ display: "flex", gap: 6 }}>
            {myPlatforms.length ? myPlatforms.slice(0, 5).map(id => <ProviderBadge key={id} p={{ id, name: platformNames[id] ?? "?" }} size={30} />) : <span className="muted" style={{ fontSize: 13 }}>Ninguna</span>}
          </span>
          <button className="tap" onClick={() => go("plataformas")} style={{ minHeight: 36, color: "var(--fire-2)", font: "800 13px var(--sans)" }}>Editar</button>
        </div>

        {/* Lo que has visto */}
        <SectionTitle action={items.length > 0 && <button className="tap" onClick={() => go("vistos")} style={{ font: "800 13px var(--sans)", color: "var(--fire-2)" }}>Ver todo</button>}>
          Lo que has visto{items.length ? ` · ${items.length}` : ""}
        </SectionTitle>
        {items.length === 0 ? (
          <div className="muted" style={{ fontSize: 13.5, lineHeight: 1.5 }}>Cuando marques «La he visto» en una ficha, aparecerá aquí.</div>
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

        {/* Opiniones */}
        {reviews.length > 0 && (
          <>
            <SectionTitle>Tus últimas opiniones</SectionTitle>
            <div style={{ display: "grid", gap: 10 }}>
              {reviews.slice(0, 3).map(w => {
                const k = keyOf(w), asking = delKey === k;
                return (
                  <div key={k} style={{ ...box, display: "grid" }}>
                    <button className="tap" onClick={() => open({ id: w.id, type: w.type, title: w.title, year: w.year, poster: w.poster })} style={{ padding: "14px 16px 6px", display: "grid", gap: 6, textAlign: "left", color: "var(--ink)" }}>
                      <span style={{ display: "flex", justifyContent: "space-between", gap: 10 }}><b style={{ font: "800 14px var(--sans)" }}>{w.title}</b><Llamas n={w.rating} /></span>
                      {w.body && <span style={{ fontSize: 13.5, lineHeight: 1.45, color: "var(--mid)", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>«{w.body}»</span>}
                    </button>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 16px 6px" }}>
                      <span className="muted" style={{ font: "700 12px var(--sans)" }}>{w.reactions.slice(0, 2).join(" · ") || (w.type === "movie" ? "Peli" : "Serie")}</span>
                      <button className="tap" onClick={async () => {
                        if (!asking) { setDelKey(k); setTimeout(() => setDelKey(x => (x === k ? null : x)), 4000); return; }
                        setDelKey(null);
                        notify((await removeOpinion(w)) ? { title: "Opinión borrada" } : { title: "No se ha podido borrar" });
                      }} style={{ minHeight: 36, padding: "0 2px", font: "800 12.5px var(--sans)", color: asking ? "#ff8a98" : "var(--low)" }}>{asking ? "¿Seguro? Toca otra vez" : "Borrar"}</button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Gente */}
        {account && (
          <>
            <SectionTitle>Gente</SectionTitle>
            <div style={box}>
              <button className="tap" onClick={() => go("amigos")} style={rowStyle}>Amigos <span className="muted">{following.length} →</span></button>
              <button className="tap" onClick={() => go("match")} style={rowStyle}>Tu match <span className="muted">→</span></button>
              <button className="tap" onClick={invite} style={{ ...rowStyle, borderBottom: 0, color: "var(--fire-2)", fontWeight: 800 }}>Invitar a tu cuadrilla <span>+</span></button>
            </div>
          </>
        )}

        {/* Avisos */}
        <SectionTitle>Avisos</SectionTitle>
        <div style={box}>
          {!isStandalone() && (
            <div style={{ ...rowStyle, display: "block", padding: "14px 16px" }}>
              <div style={{ font: "800 14.5px var(--sans)" }}>Instala HYPE</div>
              <div className="muted" style={{ fontSize: 12.5, marginTop: 3 }}>Con su icono, a pantalla completa y con avisos en el móvil.</div>
              <button className="tap" onClick={doInstall} style={{ marginTop: 10, minHeight: 38, padding: "0 14px", borderRadius: 999, background: "var(--ink)", color: "var(--bg)", font: "800 12.5px var(--sans)" }}>{canInstall ? "Instalar" : "Cómo instalarla"}</button>
              {help && <div style={{ fontSize: 13, lineHeight: 1.5, marginTop: 10 }}>{isIOS() ? <>En Safari: <b>Compartir</b> → <b>Añadir a pantalla de inicio</b>. Luego ábrela desde el icono.</> : <>En Chrome: menú <b>⋮</b> → <b>Instalar aplicación</b>.</>}</div>}
            </div>
          )}
          {!account ? (
            <div style={{ ...rowStyle, borderBottom: 0, color: "var(--mid)", fontWeight: 600, fontSize: 13.5 }}>Revisamos tu radar cada vez que abres la app.</div>
          ) : push === "on" || push === "off" ? (
            <>
              <button className="tap" role="switch" aria-checked={push === "on"} onClick={togglePush} disabled={pushBusy} style={{ ...rowStyle, minHeight: 64 }}>
                <span><span style={{ display: "block" }}>Avisarme cuando llegue algo</span><span className="muted" style={{ display: "block", fontSize: 12, fontWeight: 600, marginTop: 2 }}>Aunque tengas la app cerrada</span></span>
                <span style={{ width: 46, height: 28, borderRadius: 14, padding: 3, boxSizing: "border-box", flexShrink: 0, background: push === "on" ? "var(--flame-deep)" : "var(--raised)", transition: "background .2s" }}>
                  <span style={{ display: "block", width: 22, height: 22, borderRadius: 11, background: "#fff", transform: `translateX(${push === "on" ? 18 : 0}px)`, transition: "transform .2s" }} />
                </span>
              </button>
              {push === "on" && <button className="tap" onClick={testPush} style={{ ...rowStyle, borderBottom: 0 }}>Enviar un aviso de prueba <span className="muted">→</span></button>}
            </>
          ) : (
            <div style={{ ...rowStyle, borderBottom: 0, display: "block", padding: "14px 16px", fontWeight: 600, fontSize: 13.5, lineHeight: 1.5, color: "var(--mid)" }}>
              {push === "needs-install" ? "Para recibir avisos en el iPhone, instala HYPE y ábrela desde su icono."
                : push === "denied" ? <>Has bloqueado los avisos. Actívalos en <b style={{ color: "var(--ink)" }}>Ajustes del iPhone → Notificaciones → HYPE</b>.</>
                : push === "not-configured" ? "Los avisos aún no están configurados en el servidor."
                : push === "unsupported" ? "Este navegador no admite avisos. En iPhone necesitas iOS 16.4 o más."
                : "Comprobando…"}
            </div>
          )}
        </div>

        {/* Cuenta */}
        <SectionTitle>{account ? "Cuenta" : "Tus datos"}</SectionTitle>
        {account ? (
          <>
            <div style={box}>
              <div style={{ ...rowStyle, cursor: "default" }}>Correo <span className="muted" style={{ fontWeight: 600, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user?.email}</span></div>
              <button className="tap" onClick={changePassword} style={rowStyle}>Cambiar contraseña <span className="muted">→</span></button>
              <button className="tap" onClick={() => (confirmOut ? resetAll() : setConfirmOut(true))} style={{ ...rowStyle, borderBottom: 0, color: confirmOut ? "#ff8a98" : "var(--ink)" }}>{confirmOut ? "Pulsa otra vez para cerrar sesión" : "Cerrar sesión"}</button>
            </div>
            <button className="tap" onClick={doDelete} style={{ display: "block", textAlign: "center", width: "100%", marginTop: 12, minHeight: 44, padding: "0 16px", borderRadius: 14, border: `1px solid ${delStep ? "#ff5a6e" : "transparent"}`, color: "#ff8a98", font: "700 13px var(--sans)" }}>
              {delStep === 0 ? "Borrar mi cuenta" : delStep === 1 ? "Se borrará todo: radar, vistos, opiniones y amigos. ¿Seguro?" : "Pulsa otra vez para borrarla para siempre"}
            </button>
            <p className="muted" style={{ fontSize: 11.5, lineHeight: 1.5, textAlign: "center", margin: "8px 0 0" }}>Tus opiniones con llamas y tu nombre los ve la gente con cuenta. Lo que marcas como visto sin opinar solo lo ves tú.</p>
          </>
        ) : (
          <div style={box}>
            <button className="tap" onClick={() => (confirmOut ? resetAll() : setConfirmOut(true))} style={{ ...rowStyle, borderBottom: 0, color: "#ff8a98", justifyContent: "center" }}>{confirmOut ? "Pulsa otra vez para borrarlo todo" : "Borrar mis datos de este móvil"}</button>
          </div>
        )}

        <p className="muted" style={{ fontSize: 11.5, lineHeight: 1.5, textAlign: "center", margin: "22px 0 0" }}>
          This product uses the TMDB API but is not endorsed or certified by TMDB.<br />Disponibilidad en España: JustWatch · HYPE
        </p>
      </div>
    </div>
  );
}

// ─── Lo que has visto ────────────────────────────────────────────────────────

export function Vistos() {
  const { watched, open } = useHype();
  const [tab, setTab] = useState<"todo" | MediaType>("todo");
  const [best, setBest] = useState(false);
  const all = useMemo(() => Object.values(watched), [watched]);
  const list = all.filter(w => tab === "todo" || w.type === tab).sort((a, b) => (best ? (b.rating ?? 0) - (a.rating ?? 0) || b.at - a.at : b.at - a.at));
  const groups: { label: string; items: WatchedItem[] }[] = [];
  if (best) groups.push({ label: "Por nota", items: list });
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
        <h1 style={{ margin: 0, font: "800 22px var(--display)", letterSpacing: "-.04em" }}>Lo que has visto</h1>
      </header>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 20px 12px", flexShrink: 0 }}>
        <div role="group" aria-label="Filtrar" style={{ display: "flex", gap: 6 }}>
          {([["todo", "Todo"], ["tv", "Series"], ["movie", "Pelis"]] as const).map(([k, l]) => (
            <button key={k} className={`tap chip${tab === k ? " on" : ""}`} aria-pressed={tab === k} onClick={() => setTab(k)} style={{ padding: "7px 11px", fontSize: 12.5 }}>{l} {count(k)}</button>
          ))}
        </div>
        <button className="tap" onClick={() => setBest(b => !b)} style={{ minHeight: 38, color: "var(--fire-2)", font: "800 12.5px var(--sans)", whiteSpace: "nowrap" }}>{best ? "Mejor nota" : "Más recientes"} ▾</button>
      </div>
      <div className="scroll" style={{ paddingBottom: 20 }}>
        {list.length === 0 ? (
          <div className="pad muted" style={{ fontSize: 14, lineHeight: 1.5, paddingTop: 20 }}>Aún no has marcado nada como visto. En cada ficha tienes el botón «¿La has visto? Márcala».</div>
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
  return <button className="tap icon-btn" onClick={back} aria-label="Volver" style={{ border: 0, marginLeft: -8 }}>{I.back}</button>;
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
    try { setPhoto(await squarePhoto(f)); } catch { notify({ title: "No se ha podido abrir la foto", text: "Prueba con otra." }); }
  };
  const save = async () => {
    if (!ok || busy) return;
    setBusy(true);
    const r = await setPublicName(name, photo !== avatar ? photo : undefined);
    setBusy(false);
    if (r === "noavatar") notify({ title: "Nombre guardado", text: "La foto no: falta un paso en la base de datos (perfil-y-capitulos.sql).", ms: 7000 });
    else if (r) { notify({ title: "Perfil guardado" }); back(); }
    else notify({ title: "No se ha podido guardar", text: "Revisa la conexión y vuelve a probar." });
  };
  const shown = name.trim() || (user?.email?.split("@")[0] ?? "?");

  return (
    <div className="screen">
      <Header back title="Editar perfil" />
      <div className="scroll" style={{ padding: "6px 20px 28px" }}>
        <div style={{ display: "grid", justifyItems: "center", gap: 12 }}>
          <button className="tap" onClick={() => file.current?.click()} aria-label="Cambiar foto" style={{ position: "relative", borderRadius: "50%" }}>
            <Avatar name={shown} hue={hueOf(shown)} src={photo} size={112} />
            <span style={{ position: "absolute", right: 2, bottom: 2, width: 34, height: 34, borderRadius: "50%", background: "var(--flame-deep)", border: "3px solid var(--bg)", display: "grid", placeItems: "center", color: "#fff" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
            </span>
          </button>
          <div style={{ display: "flex", gap: 18 }}>
            <button className="tap" onClick={() => file.current?.click()} style={{ minHeight: 40, font: "800 14px var(--sans)", color: "var(--fire-2)" }}>{photo ? "Cambiar foto" : "Añadir foto"}</button>
            {photo && <button className="tap" onClick={() => setPhoto(null)} style={{ minHeight: 40, font: "800 14px var(--sans)", color: "var(--low)" }}>Quitar foto</button>}
          </div>
          <input ref={file} type="file" accept="image/*" hidden onChange={e => { pick(e.target.files?.[0]); e.target.value = ""; }} />
        </div>

        <label style={{ display: "block", marginTop: 22 }}>
          <span className="label" style={{ display: "block", marginBottom: 8 }}>Tu nombre en HYPE</span>
          <input value={name} onChange={e => setName(e.target.value)} maxLength={30} placeholder="Ej.: Anne" autoComplete="nickname"
            style={{ width: "100%", boxSizing: "border-box", padding: "14px 15px", borderRadius: 14, background: "var(--card)", border: "1px solid var(--line)", color: "var(--ink)", fontSize: 16, outline: "none" }} />
        </label>
        <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.5, margin: "8px 0 0" }}>Tu nombre y tu foto los ve la gente que lee tus opiniones y tus amigos.</p>

        <button className="tap btn primary" onClick={save} disabled={!ok || busy || !changed} style={{ marginTop: 22, opacity: ok && changed ? 1 : 0.55 }}>{busy ? "Guardando…" : "GUARDAR"}</button>
      </div>
    </div>
  );
}
