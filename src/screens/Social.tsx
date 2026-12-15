import { tr, fmtDate } from "../i18n";
import { useEffect, useMemo, useState } from "react";
import { useHype, keyOf, useKeep } from "../store";
import type { Detail, Media, WatchedItem } from "../types";
import { CATEGORIES, catName } from "../genres";
import { Header, I, Poster } from "../components/ui";
import { drawShare, shareImage, type ShareKind } from "../lib/wrappedImage";
import { FollowRequests } from "./Agenda";
import { loadFriends, PersonRow, SearchBox, usePeopleSearch, FollowButton } from "../components/People";

// ─── Piezas comunes ──────────────────────────────────────────────────────────

const FLAME = "M12 2.5c2.2 4.3 6.5 6.4 6.5 11.6a6.5 6.5 0 0 1-13 0c0-3.2 1.8-5.3 3.2-6.4.1 2 1 3.3 2.3 3.6-.4-3.3.1-6.3 1-8.8z";
const RATING_NAMES = [tr("Floja"), tr("Normal"), tr("Está bien"), tr("Muy buena"), tr("¡Me ha dado HYPE!")];
// Se guardan en castellano y se muestran traducidas
export const REACTIONS = [tr("Me ha flipado"), tr("Final brutal"), tr("Lenta al principio"), tr("La recomiendo"), tr("No es para mí")];

export function Flames({ n, size = 14 }: { n: number; size?: number }) {
  return (
    <span style={{ display: "inline-flex", gap: 2 }} aria-label={tr("{0} de 5 llamas", n)}>
      {[1, 2, 3, 4, 5].map(i => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden><path d={FLAME} fill={i <= n ? "var(--fire)" : "rgba(255,243,236,.16)"} /></svg>
      ))}
    </span>
  );
}

export function Avatar({ name, hue, size = 34, src }: { name: string; hue: number; size?: number; src?: string | null }) {
  if (src) return <img src={src} alt="" aria-hidden style={{ width: size, height: size, flexShrink: 0, borderRadius: "50%", objectFit: "cover", display: "block" }} />;
  return (
    <span aria-hidden style={{ width: size, height: size, flexShrink: 0, borderRadius: "50%", display: "grid", placeItems: "center", background: `hsl(${hue} 62% 42%)`, color: "#fff", font: `800 ${Math.round(size * 0.42)}px var(--display)` }}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

const ago = (iso: string) => {
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (s < 3600) return tr("hace {0} min", Math.max(1, Math.round(s / 60)));
  if (s < 86400) return tr("hace {0} h", Math.round(s / 3600));
  const d = Math.round(s / 86400);
  return d === 1 ? "ayer" : tr("hace {0} días", d);
};

function NeedAccount({ what }: { what: string }) {
  const { tab } = useHype();
  return (
    <div style={{ flex: 1, display: "grid", placeItems: "center", padding: "0 32px 40px", textAlign: "center" }}>
      <div>
        <div className="h2" style={{ fontSize: 20 }}>{tr("Necesitas una cuenta")}</div>
        <p className="muted" style={{ fontSize: 14, margin: "10px 0 20px" }}>{what}</p>
        <button className="tap btn ghost" onClick={() => tab("ajustes")}>{tr("Ir a «Tú»")}</button>
      </div>
    </div>
  );
}

/** Al entrar sin nombre: lo pedimos para que tus amigos te encuentren */
export function NamePrompt() {
  const { synced, publicName, user, isCloud, screen } = useHype();
  const [later, setLater] = useState(() => { try { return sessionStorage.getItem("hype:nombre-luego") === "1"; } catch { return false; } });
  if (!isCloud || !user || !synced || publicName || later || ["bienvenida", "cuenta", "plataformas"].includes(screen)) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label={tr("Tu nombre en HYPE")} style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(8,5,4,.75)", display: "grid", placeItems: "center", padding: 20 }}>
      <div className="a-rise" style={{ width: "min(420px, 100%)", padding: "20px 0 16px", borderRadius: 24, background: "#21150f", border: "1px solid var(--line)", boxShadow: "0 30px 70px rgba(0,0,0,.6)" }}>
        <NameSetup />
        <button className="tap" onClick={() => { try { sessionStorage.setItem("hype:nombre-luego", "1"); } catch { /* nada */ } setLater(true); }} style={{ display: "block", margin: "10px auto 0", minHeight: 40, font: "700 13px var(--sans)", color: "var(--low)" }}>{tr("Ahora no")}</button>
      </div>
    </div>
  );
}

/** Pide el nombre que verán los demás (una vez) */
function NameSetup() {
  const { setPublicName, notify } = useHype();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const ok = name.trim().length >= 2 && name.trim().length <= 30;
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ok || busy) return;
    setBusy(true);
    const r = await setPublicName(name);
    if (r === "taken") notify({ title: tr("Ese nombre ya está cogido"), text: tr("Ya hay alguien que se llama «{0}». Prueba con otro.", name.trim()), ms: 6000 });
    else if (typeof r === "object") notify({ title: tr("No se ha podido guardar el nombre"), text: r.error, ms: 9000 });
    setBusy(false);
  };
  return (
    <form onSubmit={save} className="pad" style={{ display: "grid", gap: 14, paddingTop: 10 }}>
      <div className="h2" style={{ fontSize: 22 }}>{tr("¿Cómo te llamamos?")}</div>
      <p className="muted" style={{ fontSize: 14, margin: 0 }}>{tr("Es el nombre con el que tus amigos te encontrarán, y el que verá la gente que lea tus opiniones. Tiene que ser solo tuyo. Puedes cambiarlo cuando quieras.")}</p>
      <label>
        <span className="label" style={{ display: "block", marginBottom: 8 }}>{tr("Tu nombre en HYPE")}</span>
        <input value={name} onChange={e => setName(e.target.value)} maxLength={30} placeholder={tr("Ej.: Anne")} autoComplete="nickname"
          style={{ width: "100%", boxSizing: "border-box", padding: "14px 15px", borderRadius: 14, background: "var(--card)", border: "1px solid var(--line)", color: "var(--ink)", fontSize: 16, outline: "none" }} />
      </label>
      <button type="submit" className="tap btn primary" disabled={!ok || busy} style={{ opacity: ok ? 1 : 0.6 }}>{busy ? tr("Un momento…") : tr("GUARDAR")}</button>
    </form>
  );
}

const SKIP_KEY = "hype:sin-opinar";
const skipped = (): string[] => { try { return JSON.parse(localStorage.getItem(SKIP_KEY) || "[]"); } catch { return []; } };
const skip = (k: string) => { try { localStorage.setItem(SKIP_KEY, JSON.stringify([...skipped().filter(x => x !== k), k].slice(-300))); } catch { /* nada */ } };

const circleStyle = (on = false) => ({ width: 52, height: 52, flexShrink: 0, borderRadius: "50%", display: "grid", placeItems: "center", border: on ? 0 : "1px solid rgba(255,243,236,.16)", background: on ? "var(--flash)" : "var(--card)", color: on ? "var(--on-flash)" : "var(--ink)" }) as const;
export function Circle({ label, onClick, children, on, disabled }: { label: string; onClick: () => void; children: React.ReactNode; on?: boolean; disabled?: boolean }) {
  return <button className="tap" onClick={onClick} aria-label={label} title={label} disabled={disabled} style={{ ...circleStyle(on), opacity: disabled ? 0.5 : 1 }}><span style={{ width: 20, height: 20, display: "grid" }}>{children}</span></button>;
}

// ─── En la ficha: acciones + «La he visto» + tu opinión ─────────────────────

export function SeenCard({ d, m, onPublished, hypeButton, circles }: { d: Detail | null; m: Media; onPublished?: () => void; hypeButton: React.ReactNode; circles: React.ReactNode }) {
  const { watched, markWatched, unmarkWatched, saveOpinion, removeOpinion, isCloud, user, notify } = useHype();
  const k = keyOf(m);
  const w = watched[k];
  const [rating, setRating] = useState(w?.rating ?? 0);
  const [reactions, setReactions] = useState<string[]>(w?.reactions ?? []);
  const [body, setBody] = useState(w?.body ?? "");
  const [spoiler, setSpoiler] = useState(w?.spoiler ?? false);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [dismissed, setDismissed] = useState(() => skipped().includes(k));
  const [confirmDel, setConfirmDel] = useState(false);
  const social = isCloud && !!user;

  useEffect(() => { setRating(w?.rating ?? 0); setReactions(w?.reactions ?? []); setBody(w?.body ?? ""); setSpoiler(w?.spoiler ?? false); setEditing(false); setDismissed(skipped().includes(k)); }, [k]); // eslint-disable-line react-hooks/exhaustive-deps

  const published = !!w?.rating && w.rating === rating && (w.body ?? "") === body.trim() && w.spoiler === spoiler && w.reactions.join() === reactions.join();
  const publish = async () => {
    if (!rating || busy) return;
    setBusy(true);
    const ok = await saveOpinion(m, { rating, reactions, body, spoiler });
    setBusy(false);
    if (ok) { setEditing(false); onPublished?.(); }
    notify(ok ? { title: social ? tr("¡Publicada!") : tr("Guardada"), text: social ? tr("Tu opinión ya la pueden leer los demás.") : tr("Tu opinión se ha guardado en este móvil.") } : { title: tr("No se ha podido"), text: tr("Revisa la conexión y vuelve a probar.") });
  };
  const notNow = () => { skip(k); setDismissed(true); setEditing(false); setRating(w?.rating ?? 0); };
  const delOpinion = async () => {
    if (!confirmDel) { setConfirmDel(true); setTimeout(() => setConfirmDel(false), 4000); return; }
    setConfirmDel(false);
    const ok = await removeOpinion(m);
    if (ok) { setRating(0); setReactions([]); setBody(""); setSpoiler(false); setEditing(false); skip(k); setDismissed(true); onPublished?.(); }
    notify(ok ? { title: tr("Opinión borrada") } : { title: tr("No se ha podido borrar") });
  };
  const mark = () => { if (d) { markWatched(d); setDismissed(false); setEditing(false); setRating(0); } };
  const flameRow = (size: number, onPick: (n: number) => void, value: number) => (
    <div role="group" aria-label={tr("Valoración")} style={{ display: "flex", gap: 6 }}>
      {[1, 2, 3, 4, 5].map(n => (
        <button key={n} className="tap" onClick={() => onPick(n)} aria-label={tr("{0} llamas", n)} aria-pressed={value === n}
          style={{ flex: 1, height: size, borderRadius: 14, border: 0, background: "var(--raised)", display: "grid", placeItems: "center" }}>
          <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden><path d={FLAME} fill={n <= value ? "var(--fire)" : "rgba(255,243,236,.16)"} /></svg>
        </button>
      ))}
    </div>
  );
  const showQuick = !!w && !w.rating && !dismissed && !editing;
  const showForm = !!w && editing;

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        {w ? (
          <div style={{ flex: 1, minWidth: 0, minHeight: 52, boxSizing: "border-box", display: "flex", alignItems: "center", gap: 10, padding: "0 6px 0 14px", borderRadius: 999, background: "var(--card)", border: "1px solid var(--line)" }}>
            <button className="tap" onClick={() => unmarkWatched(m)} aria-label={tr("Quitar de vistas")} title={tr("Quitar de vistas")} style={{ width: 24, height: 24, borderRadius: "50%", background: "var(--flash)", color: "var(--on-flash)", display: "grid", placeItems: "center", flexShrink: 0 }}><span style={{ width: 14, height: 14, display: "grid" }}>{I.check}</span></button>
            <span style={{ font: "800 14px var(--sans)" }}>{tr("Vista")}</span>
            {w.rating ? <Flames n={w.rating} size={15} /> : <span className="muted" style={{ font: "700 12.5px var(--sans)" }}>{tr("sin nota")}</span>}
            <button className="tap" onClick={() => { setEditing(true); setDismissed(false); }} style={{ marginLeft: "auto", minHeight: 40, padding: "0 10px", font: "800 13px var(--sans)", color: "var(--fire-2)" }}>{w.rating ? tr("Editar") : tr("Opinar")}</button>
          </div>
        ) : (
          <>
            <div style={{ flex: 1, minWidth: 0 }}>{hypeButton}</div>
            <Circle label={tr("La he visto")} onClick={mark} disabled={!d}>{I.check}</Circle>
          </>
        )}
        {circles}
      </div>

      {showQuick && (
        <div className="a-rise" style={{ display: "grid", gap: 12, padding: 16, borderRadius: 20, background: "var(--card)", border: "1px solid rgba(255,210,63,.35)" }}>
          <div style={{ font: "800 15px var(--display)", letterSpacing: "-.02em" }}>{tr("¡Vista! ¿Qué te ha parecido?")}</div>
          {flameRow(50, n => { setRating(n); setEditing(true); }, 0)}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <button className="tap" onClick={notNow} style={{ minHeight: 40, padding: "0 16px", borderRadius: 999, border: "1px solid var(--line)", color: "var(--ink)", font: "800 13px var(--sans)" }}>{tr("Ahora no")}</button>
            <span className="muted" style={{ fontSize: 12 }}>{tr("Toca una llama para opinar")}</span>
          </div>
        </div>
      )}

      {showForm && (
        <div style={{ display: "grid", gap: 14, padding: 16, borderRadius: 20, background: "var(--card)", border: "1px solid var(--line)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
            <span style={{ font: "800 15px var(--display)", letterSpacing: "-.02em" }}>{tr("¿Qué te ha parecido?")}</span>
            <span style={{ font: "800 12.5px var(--sans)", color: "var(--fire-2)" }}>{rating ? RATING_NAMES[rating - 1] : ""}</span>
          </div>
          {flameRow(50, setRating, rating)}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
            {REACTIONS.map(r => {
              const on = reactions.includes(r);
              return <button key={r} className={`tap chip${on ? " on" : ""}`} aria-pressed={on} onClick={() => setReactions(on ? reactions.filter(x => x !== r) : [...reactions, r])} style={{ fontSize: 12.5 }}>{tr(r)}</button>;
            })}
          </div>
          <label>
            <span className="label" style={{ display: "block", marginBottom: 8 }}>{tr("Tu opinión (opcional)")}</span>
            <textarea value={body} onChange={e => setBody(e.target.value.slice(0, 600))} rows={3} placeholder={tr("Cuéntalo sin destripar nada…")}
              style={{ width: "100%", boxSizing: "border-box", resize: "none", borderRadius: 14, border: "1px solid var(--line)", background: "var(--bg)", color: "var(--ink)", padding: "12px 14px", fontSize: 15, fontFamily: "inherit", outline: "none" }} />
          </label>
          <button className="tap" role="switch" aria-checked={spoiler} onClick={() => setSpoiler(s => !s)} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 40, font: "700 13px var(--sans)", color: "var(--ink)" }}>
            <span style={{ width: 42, height: 24, borderRadius: 12, padding: 3, boxSizing: "border-box", background: spoiler ? "var(--fire)" : "var(--raised)", transition: "background .2s" }}>
              <span style={{ display: "block", width: 18, height: 18, borderRadius: 9, background: "#fff", transform: `translateX(${spoiler ? 18 : 0}px)`, transition: "transform .2s" }} />
            </span>
            {tr("Tiene spoilers")}
          </button>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            {w.rating
              ? <button className="tap" onClick={() => { setRating(w.rating ?? 0); setReactions(w.reactions); setBody(w.body ?? ""); setSpoiler(w.spoiler); setEditing(false); }} style={{ minHeight: 44, padding: "0 16px", borderRadius: 999, border: "1px solid var(--line)", color: "var(--ink)", font: "800 13px var(--sans)" }}>{tr("Cancelar")}</button>
              : <button className="tap" onClick={notNow} style={{ minHeight: 44, padding: "0 16px", borderRadius: 999, border: "1px solid var(--line)", color: "var(--ink)", font: "800 13px var(--sans)" }}>{tr("Ahora no")}</button>}
            <button className="tap" onClick={publish} disabled={!rating || busy || published}
              style={{ minHeight: 44, padding: "0 20px", borderRadius: 999, border: 0, background: published ? "var(--raised)" : "var(--flame-deep)", color: "#fff", font: "800 13.5px var(--sans)", opacity: rating ? 1 : 0.5 }}>
              {busy ? "…" : published ? tr("Publicada ✓") : social ? tr("Publicar") : tr("Guardar")}
            </button>
          </div>
          {w.rating && <button className="tap" onClick={delOpinion} style={{ justifySelf: "center", minHeight: 36, font: "700 12.5px var(--sans)", color: confirmDel ? "#ff8a98" : "var(--low)" }}>{confirmDel ? tr("¿Seguro? Toca otra vez para borrarla") : tr("Borrar mi opinión")}</button>}
          {!social && <div className="muted" style={{ fontSize: 12 }}>{tr("Sin cuenta, tu opinión solo se guarda en este móvil.")}</div>}
        </div>
      )}
    </div>
  );
}

/** Opiniones de una peli: las de perfiles privados llegan sin nombre (title_reviews en privacidad.sql) */
async function titleReviews(cloud: any, t: number, mt: string): Promise<any[]> {
  const { data, error } = await cloud.rpc("title_reviews", { t, mt });
  if (!error && Array.isArray(data)) return data;
  const { data: rows } = await cloud.from("watched").select("id,user_id,rating,reactions,body,spoiler,updated_at").eq("media_type", mt).eq("tmdb_id", t).not("rating", "is", null).order("updated_at", { ascending: false }).limit(60);
  return rows ?? [];
}

/** Al final de la ficha: dos opiniones y «Ver todas» */
export function OpinionesPreview({ m, refresh }: { m: Media; refresh: number }) {
  const { cloud, user, go, openUser } = useHype();
  const [rows, setRows] = useState<(Review & { count?: number })[] | null>(null);
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!cloud || !user) return;
    (async () => {
      const data = await titleReviews(cloud, m.id, m.type);
      const c = data.length;
      const list = data.filter((r: any) => r.body && !r.spoiler).slice(0, 2);
      const uids = list.map((r: any) => r.user_id).filter(Boolean);
      const { data: ps } = uids.length ? await cloud.from("public_profiles").select("*").in("id", uids) : { data: [] as any[] };
      const P = new Map((ps ?? []).map((p: any) => [p.id, p]));
      setCount(c ?? 0);
      setRows(list.map((r: any) => ({ ...r, name: r.user_id === user.id ? tr("Tú") : P.get(r.user_id)?.name ?? tr("Alguien de HYPE"), hue: P.get(r.user_id)?.hue ?? 20, avatar: P.get(r.user_id)?.avatar ?? null, likes: 0, liked: false })));
    })().catch(() => setRows([]));
  }, [cloud, user, m.id, m.type, refresh]);
  if (!cloud || !user || rows === null) return null;
  return (
    <section style={{ marginTop: 26, paddingBottom: 26 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <h2 className="h2">{tr("Opiniones")}</h2>
        {count > 0 && <button className="tap" onClick={() => go("opiniones")} style={{ minHeight: 36, font: "800 13px var(--sans)", color: "var(--fire-2)" }}>{tr("Ver")} {count === 1 ? tr("la opinión") : tr("las {0}", count)}</button>}
      </div>
      {!rows.length ? (
        <p className="muted" style={{ fontSize: 13.5, margin: "8px 0 0" }}>{count ? tr("Hay notas, pero sin comentario todavía.") : tr("Aún nadie ha opinado. Cuando la veas, sé la primera.")}</p>
      ) : rows.map(r => (
        <div key={r.id} style={{ display: "flex", gap: 10, padding: "12px 0", borderTop: "1px solid var(--line)" }}>
          <button className="tap" disabled={!r.user_id} onClick={() => r.user_id && openUser(r.user_id)} aria-label={r.user_id ? tr("Ver el perfil de {0}", r.name) : r.name} style={{ alignSelf: "flex-start" }}><Avatar name={r.name} hue={r.hue} src={r.avatar} size={32} /></button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, font: "800 13.5px var(--sans)" }}><button className="tap" disabled={!r.user_id} onClick={() => r.user_id && openUser(r.user_id)} style={{ color: "var(--ink)", font: "inherit", textAlign: "left" }}>{r.name}</button><Flames n={r.rating} size={12} /></div>
            <div style={{ fontSize: 13.5, lineHeight: 1.45, color: "var(--mid)", marginTop: 4, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{r.body}</div>
          </div>
        </div>
      ))}
    </section>
  );
}

// ─── Opiniones de la gente ───────────────────────────────────────────────────

type Review = { id: number; user_id: string | null; rating: number; reactions: string[]; body: string | null; spoiler: boolean; updated_at: string; name: string; hue: number; avatar?: string | null; likes: number; liked: boolean };

export function Opiniones() {
  const { current, cloud, user, following, openUser } = useHype();
  const [list, setList] = useState<Review[] | null>(null);
  const [tab, setTab] = useKeep<"todas" | "sin" | "amigos">("op:tab", "todas");
  const [open, setOpen] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (!cloud || !current || !user) return;
    (async () => {
      const rows = await titleReviews(cloud, current.id, current.type);
      const ids = rows.map((r: any) => r.id);
      const users = [...new Set(rows.map((r: any) => r.user_id).filter(Boolean))] as string[];
      const [{ data: profs }, { data: likes }] = await Promise.all([
        users.length ? cloud.from("public_profiles").select("*").in("id", users) : Promise.resolve({ data: [] as any[] }),
        ids.length ? cloud.from("review_likes").select("watched_id,user_id").in("watched_id", ids) : Promise.resolve({ data: [] as any[] }),
      ]);
      const P = new Map((profs ?? []).map((p: any) => [p.id, p]));
      setList((rows ?? []).map((r: any) => ({
        ...r, name: r.user_id === user.id ? tr("Tú") : P.get(r.user_id)?.name ?? tr("Alguien de HYPE"), hue: P.get(r.user_id)?.hue ?? 20, avatar: P.get(r.user_id)?.avatar ?? null,
        likes: (likes ?? []).filter((l: any) => l.watched_id === r.id).length, liked: (likes ?? []).some((l: any) => l.watched_id === r.id && l.user_id === user.id),
      })));
    })().catch(() => setList([]));
  }, [cloud, current, user]);

  const toggleLike = async (r: Review) => {
    if (!cloud || !user) return;
    setList(l => l && l.map(x => (x.id === r.id ? { ...x, liked: !r.liked, likes: x.likes + (r.liked ? -1 : 1) } : x)));
    if (r.liked) await cloud.from("review_likes").delete().eq("watched_id", r.id).eq("user_id", user.id);
    else await cloud.from("review_likes").insert({ watched_id: r.id });
  };

  if (!current) return null;
  if (!cloud || !user) return <div className="screen"><Header back title={tr("Opiniones")} /><NeedAccount what={tr("Para leer y publicar opiniones, crea una cuenta o entra en la tuya.")} /></div>;
  const all = list ?? [];
  const avg = all.length ? all.reduce((a, r) => a + r.rating, 0) / all.length : 0;
  const shown = all.filter(r => tab === "todas" || (tab === "sin" && !r.spoiler) || (tab === "amigos" && !!r.user_id && following.includes(r.user_id)));

  return (
    <div className="screen">
      <Header back title={tr("Opiniones")} />
      <div className="scroll" style={{ padding: "0 20px 20px" }}>
        <div className="muted" style={{ fontSize: 13, marginTop: -6, marginBottom: 14 }}>{current.title}</div>
        {list === null ? <div className="skel" style={{ height: 120, borderRadius: 20 }} /> : all.length === 0 ? (
          <div style={{ padding: 18, borderRadius: 20, background: "var(--card)", border: "1px solid var(--line)", fontSize: 14 }}>
            <b>{tr("Aún no hay opiniones.")}</b>
            <div className="muted" style={{ marginTop: 4 }}>{tr("Si la has visto, márcala en la ficha y sé la primera persona en opinar.")}</div>
          </div>
        ) : (
          <>
            <div style={{ display: "flex", gap: 18, alignItems: "center", padding: 16, borderRadius: 20, background: "var(--card)", border: "1px solid var(--line)" }}>
              <div style={{ display: "grid", justifyItems: "center", gap: 4 }}>
                <span style={{ font: "900 40px/1 var(--display)", letterSpacing: "-.05em" }}>{avg.toFixed(1).replace(".", ",")}</span>
                <Flames n={Math.round(avg)} />
                <span className="muted" style={{ fontSize: 11.5 }}>{all.length === 1 ? tr("1 opinión") : tr("{0} opiniones", all.length)}</span>
              </div>
              <div style={{ flex: 1, display: "grid", gap: 5 }}>
                {[5, 4, 3, 2, 1].map(n => {
                  const pct = (all.filter(r => r.rating === n).length / all.length) * 100;
                  return (
                    <div key={n} style={{ display: "flex", alignItems: "center", gap: 8, font: "700 11px var(--sans)", color: "var(--mid)" }}>
                      <span style={{ width: 8 }}>{n}</span>
                      <span style={{ flex: 1, height: 6, borderRadius: 3, background: "var(--raised)", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: `${pct}%`, background: "var(--flame)" }} /></span>
                    </div>
                  );
                })}
              </div>
            </div>
            <div role="group" aria-label={tr("Filtrar")} style={{ display: "flex", gap: 8, margin: "14px 0" }}>
              {([["todas", tr("Todas")], ["sin", tr("Sin spoilers")], ["amigos", tr("Amigos")]] as const).map(([k, l]) => (
                <button key={k} className={`tap chip${tab === k ? " on" : ""}`} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>
              ))}
            </div>
            <div style={{ display: "grid", gap: 10 }}>
              {shown.length === 0 && <div className="muted" style={{ fontSize: 14, padding: "10px 0" }}>{tab === "amigos" ? tr("Ninguno de tus amigos ha opinado todavía.") : tr("No hay opiniones con este filtro.")}</div>}
              {shown.map(r => {
                const hidden = r.spoiler && !open[r.id] && r.user_id !== user.id;
                return (
                  <article key={r.id} style={{ padding: "13px 14px", borderRadius: 18, background: "var(--card)", border: "1px solid var(--line)", display: "grid", gap: 8 }}>
                    <button className="tap" disabled={!r.user_id} onClick={() => r.user_id && openUser(r.user_id)} style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--ink)", textAlign: "left", width: "100%" }}>
                      <Avatar name={r.name} hue={r.hue} src={r.avatar} />
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: "block", font: "800 13.5px var(--sans)" }}>{r.name}{!!r.user_id && following.includes(r.user_id) && <span style={{ color: "var(--fire-2)", fontWeight: 700 }}> {tr("· amiga/o")}</span>}</span>
                        <span className="muted" style={{ display: "block", fontSize: 11.5 }}>{ago(r.updated_at)}</span>
                      </span>
                      <Flames n={r.rating} size={13} />
                    </button>
                    {r.reactions.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{r.reactions.map(x => <span key={x} style={{ padding: "4px 9px", borderRadius: 999, background: "rgba(255,90,31,.14)", color: "#ffb98a", font: "700 11.5px var(--sans)" }}>{tr(x)}</span>)}</div>}
                    {r.body && (hidden ? (
                      <button className="tap" onClick={() => setOpen(o => ({ ...o, [r.id]: true }))} style={{ textAlign: "left", padding: "10px 12px", minHeight: 44, borderRadius: 12, border: "1px dashed rgba(255,90,31,.5)", background: "rgba(255,90,31,.08)", color: "#ffb98a", font: "700 13px var(--sans)" }}>
                        {tr("Contiene spoilers · Toca para leer")}
                      </button>
                    ) : <p style={{ margin: 0, fontSize: 14, lineHeight: 1.45, color: "rgba(255,243,236,.9)" }}>{r.body}</p>)}
                    <button className="tap" onClick={() => toggleLike(r)} aria-pressed={r.liked} disabled={r.user_id === user.id}
                      style={{ justifySelf: "start", display: "flex", alignItems: "center", gap: 6, minHeight: 32, font: "700 12px var(--sans)", color: r.liked ? "var(--fire-2)" : "var(--mid)" }}>
                      {r.liked ? "♥" : "♡"} {r.likes}
                    </button>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── HYPE Wrapped ────────────────────────────────────────────────────────────

export const GENRE_NAME = new Map<number, string>();
for (const c of CATEGORIES) for (const id of [...(c.movie ?? []), ...(c.tv ?? [])]) if (!GENRE_NAME.has(id)) GENRE_NAME.set(id, catName(c));

export function wrappedStats(items: WatchedItem[]) {
  const year = new Date().getFullYear();
  const list = items.filter(w => new Date(w.at).getFullYear() === year);
  const minutes = list.reduce((a, w) => a + (w.minutes || 0), 0);
  const counts = new Map<number, number>();
  for (const w of list) for (const g of w.genres) counts.set(g, (counts.get(g) ?? 0) + 1);
  const topGenre = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  const rated = list.filter(w => w.rating);
  const avg = rated.length ? rated.reduce((a, w) => a + (w.rating ?? 0), 0) / rated.length : 0;
  const top = [...list].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.at - a.at).slice(0, 5);
  const series = list.filter(w => w.type === "tv").length;
  const hours = Math.round(minutes / 60);
  const persona =
    hours >= 60 ? { name: tr("Modo maratón"), text: tr("Cuando algo te engancha, no hay quien te pare. El sofá ya tiene tu forma.") }
    : rated.length >= 3 && avg <= 3 ? { name: tr("Crítica sin piedad"), text: tr("No regalas ni una llama. Si algo te gusta, es que es bueno de verdad.") }
    : rated.length >= 3 && avg >= 4.3 ? { name: tr("Corazón en llamas"), text: tr("Lo vives todo a tope. Si te da hype, lo sabe todo el mundo.") }
    : counts.size >= 5 ? { name: tr("Explorador de géneros"), text: tr("Hoy terror, mañana comedia, pasado un documental. Tú lo ves todo.") }
    : series > list.length / 2 ? { name: tr("Fan de las series"), text: tr("Lo tuyo son las historias largas: personajes que acaban siendo de la familia.") }
    : { name: tr("Cinéfilo de sofá"), text: tr("Una buena peli, una manta y nadie que hable durante la película.") };
  return { year, count: list.length, hours, days: Math.round((minutes / 60 / 24) * 10) / 10, series, movies: list.length - series,
    genre: topGenre ? GENRE_NAME.get(topGenre[0]) ?? tr("Variado") : null, genrePct: topGenre && list.length ? Math.round((topGenre[1] / list.length) * 100) : 0,
    top, rated: rated.length, persona };
}

function useCountUp(to: number, ms = 1400, delay = 250) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now() + delay;
    const tick = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - start) / ms));
      setV(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, ms, delay]);
  return v;
}

const STORY_MS = 7000;
const d = (i: number) => ({ animationDelay: `${0.15 + i * 0.12}s` });

export function Wrapped() {
  const { watched, back, publicName, user } = useHype();
  const s = useMemo(() => wrappedStats(Object.values(watched)), [watched]);
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);
  const pages = 5;
  const hours = useCountUp(page === 0 ? s.hours : 0);
  const december = new Date().getMonth() === 11;
  const name = publicName ?? (user?.email ? user.email.split("@")[0] : tr("Yo"));

  if (!december || s.count === 0) {
    return (
      <div className="screen">
        <Header back title={tr("Tu Wrapped")} />
        <div style={{ flex: 1, display: "grid", placeItems: "center", padding: "0 32px 40px", textAlign: "center" }}>
          <div>
            <div className="h2" style={{ fontSize: 20 }}>{december ? tr("Tu Wrapped {0} aún está vacío", s.year) : tr("Tu Wrapped vuelve en diciembre")}</div>
            <p className="muted" style={{ fontSize: 14, margin: "10px 0 0" }}>{december ? tr("Marca «La he visto» en las fichas de lo que veas y ponle llamas. Aquí aparecerá tu año en series y pelis.") : tr("Cada diciembre preparamos el resumen de tu año. Mientras, sigue marcando lo que ves.")}</p>
          </div>
        </div>
      </div>
    );
  }

  const next = () => setPage(p => Math.min(pages - 1, p + 1));
  const prev = () => setPage(p => Math.max(0, p - 1));
  const bg = [
    "linear-gradient(160deg, #ff8a3d 0%, #e94a0e 38%, #d81f58 72%, #5a0f2c 100%)",
    "radial-gradient(420px 360px at 100% 0%, rgba(31,111,139,.55), transparent 70%), var(--bg)",
    "radial-gradient(460px 380px at 50% 100%, rgba(255,210,63,.28), transparent 70%), var(--bg)",
    "radial-gradient(460px 380px at 0% 100%, rgba(255,90,31,.35), transparent 70%), var(--bg)",
    "var(--bg)",
  ][page];

  return (
    <div className="screen wr" style={{ background: bg, transition: "background .5s", position: "relative", overflow: "hidden" }}>
      {/* Llamas que flotan de fondo */}
      {page < 4 && (
        <div aria-hidden className="wr-flames">
          {[0, 1, 2, 3, 4].map(i => (
            <svg key={i} viewBox="0 0 24 24" style={{ left: `${8 + i * 21}%`, width: 26 + (i % 3) * 18, animationDelay: `${i * 1.3}s`, animationDuration: `${7 + (i % 3) * 2}s` }}><path d={FLAME} fill="currentColor" /></svg>
          ))}
        </div>
      )}

      {/* Barritas: se llenan con el tiempo y pasan a la siguiente */}
      <div style={{ display: "flex", gap: 5, padding: "14px 18px 0", position: "relative", zIndex: 3 }}>
        {Array.from({ length: pages }).map((_, i) => (
          <span key={i} style={{ flex: 1, height: 4, borderRadius: 2, background: "rgba(255,255,255,.3)", overflow: "hidden" }}>
            {i < page && <span style={{ display: "block", height: "100%", background: "#fff" }} />}
            {i === page && (
              <span key={page} className="wr-bar" onAnimationEnd={() => i < pages - 1 && next()}
                style={{ animationDuration: `${STORY_MS}ms`, animationPlayState: paused ? "paused" : "running" }} />
            )}
          </span>
        ))}
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 18px 0", position: "relative", zIndex: 3 }}>
        <span style={{ font: "900 17px var(--display)", letterSpacing: "-.04em" }}>HYPE <span style={{ font: "800 11px var(--sans)", letterSpacing: ".2em" }}>{tr("WRAPPED")} {s.year}</span></span>
        <button className="tap icon-btn" onClick={back} aria-label={tr("Cerrar")} style={{ border: 0, background: "rgba(0,0,0,.25)" }}>{I.close}</button>
      </div>

      <div key={page} style={{ flex: 1, display: "flex", flexDirection: "column", padding: "0 22px 18px", minHeight: 0, overflow: "auto", position: "relative", zIndex: 1 }}>
        {page === 0 && (
          <>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
              <p className="wr-in" style={{ ...d(0), margin: 0, font: "700 19px var(--sans)" }}>{tr("Este año te has pasado")}</p>
              <div className="wr-pop" style={{ ...d(1), font: "900 clamp(96px, 34vw, 140px)/0.9 var(--display)", letterSpacing: "-.07em", marginTop: 4, fontVariantNumeric: "tabular-nums" }}>{hours}</div>
              <p className="wr-in" style={{ ...d(3), margin: "6px 0 0", font: "800 24px/1.15 var(--display)", letterSpacing: "-.04em" }}>{s.hours === 1 ? tr("hora viendo series y pelis") : tr("horas viendo series y pelis")}</p>
              <p className="wr-in" style={{ ...d(5), margin: "16px 0 0", fontSize: 15.5, lineHeight: 1.45, opacity: 0.92 }}>{s.days >= 1 ? tr("Son {0} días enteros sin levantarte del sofá. Respeto.", String(s.days).replace(".", ",")) : tr("Y el año aún no ha terminado.")}</p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
              {[[s.count, tr("títulos")], [s.series, tr("series")], [s.movies, tr("pelis")]].map(([n, l], i) => (
                <div key={l} className="wr-in" style={{ ...d(7 + i), padding: "14px 12px", borderRadius: 18, background: "rgba(18,12,10,.28)" }}>
                  <div style={{ font: "900 24px var(--display)", letterSpacing: "-.04em" }}>{n}</div>
                  <div style={{ font: "700 12px var(--sans)", marginTop: 4 }}>{l}</div>
                </div>
              ))}
            </div>
          </>
        )}
        {page === 1 && (
          <>
            <p className="wr-in" style={{ ...d(0), margin: "30px 0 0", font: "700 17px var(--sans)", color: "var(--mid)" }}>{s.genre ? tr("Tu género del año") : tr("Tu año")}</p>
            <h1 className="wr-pop" style={{ ...d(1), margin: "6px 0 0", font: "900 50px/0.95 var(--display)", letterSpacing: "-.06em", color: "var(--fire)" }}>{s.genre ?? tr("Variado")}</h1>
            {s.genre && (
              <div className="wr-in" style={{ ...d(3), margin: "16px 0 0" }}>
                <div style={{ height: 10, borderRadius: 5, background: "rgba(255,243,236,.1)", overflow: "hidden" }}><div className="wr-grow" style={{ width: `${s.genrePct}%`, height: "100%", background: "var(--flame)" }} /></div>
                <p style={{ margin: "8px 0 0", fontSize: 15, color: "var(--mid)" }}>{tr("El")} {s.genrePct} {tr("% de lo que has visto.")}</p>
              </div>
            )}
            <h2 className="label wr-in" style={{ ...d(4), margin: "28px 0 12px" }}>{tr("Tu top")} {Math.min(5, s.top.length)}</h2>
            <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
              {s.top.map((w, i) => (
                <li key={keyOf(w)} className="wr-slide" style={{ ...d(5 + i), display: "flex", alignItems: "center", gap: 14 }}>
                  <span style={{ width: 24, font: "900 21px var(--display)", color: "var(--flash)" }}>{i + 1}</span>
                  <span style={{ width: 42, flexShrink: 0 }}><Poster m={{ id: w.id, title: w.title, poster: w.poster }} width={42} /></span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", font: "800 15px var(--sans)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{w.title}</span>
                    {w.rating ? <Flames n={w.rating} size={12} /> : <span className="muted" style={{ fontSize: 12 }}>{w.type === "movie" ? tr("Peli") : tr("Serie")}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </>
        )}
        {page === 2 && (() => {
          const months = Array.from({ length: 12 }, (_, m) => Object.values(watched).filter(x => { const d = new Date(x.at); return d.getFullYear() === s.year && d.getMonth() === m; }));
          const top = Math.max(1, ...months.map(x => x.length));
          const best = months.reduce((bi, x, i) => (x.length > months[bi].length ? i : bi), 0);
          const MES = Array.from({ length: 12 }, (_, i) => fmtDate(new Date(2026, i, 15), { month: "short" }).replace(".", ""));
          const MESL = Array.from({ length: 12 }, (_, i) => fmtDate(new Date(2026, i, 15), { month: "long" }));
          const hoursBest = Math.round(months[best].reduce((a, x) => a + (x.minutes || 0), 0) / 60);
          return (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
              <p className="wr-in" style={{ ...d(0), margin: 0, font: "700 17px var(--sans)", color: "var(--mid)" }}>{tr("Tu año, mes a mes")}</p>
              <h1 className="wr-pop" style={{ ...d(1), margin: "6px 0 0", font: "900 40px/1 var(--display)", letterSpacing: "-.05em" }}>{tr("Tu mes fue")} <span style={{ color: "var(--flash)" }}>{MESL[best]}</span></h1>
              <p className="wr-in" style={{ ...d(2), margin: "10px 0 0", fontSize: 15, color: "var(--mid)" }}>{months[best].length} {tr("título")}{months[best].length === 1 ? "" : "s"}{hoursBest ? tr(" · {0} horas", hoursBest) : ""}{tr(". Ese mes no hubo quien te sacara del sofá.")}</p>
              <div role="img" aria-label={tr("Títulos vistos cada mes")} style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 6, alignItems: "end", height: 180, marginTop: 28 }}>
                {months.map((x, m) => (
                  <div key={m} style={{ display: "grid", gap: 6, alignItems: "end", height: "100%" }}>
                    <div className="wr-bar-v" style={{ ...d(3 + m * 0.4), height: `${Math.max(4, (x.length / top) * 100)}%`, borderRadius: 6, background: m === best ? "var(--flame)" : "rgba(255,243,236,.18)" }} />
                    <span style={{ font: "700 10px var(--sans)", textAlign: "center", color: m === best ? "var(--ink)" : "var(--low)" }}>{MES[m]}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
        {page === 3 && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
            <p className="wr-in" style={{ ...d(0), margin: "0 0 14px", font: "700 17px var(--sans)", color: "var(--mid)" }}>{tr("Este año has sido…")}</p>
            <div className="wr-pop" style={{ ...d(1), padding: "24px 22px", borderRadius: 28, background: "var(--flash)", color: "var(--on-flash)" }}>
              <p style={{ margin: 0, font: "800 12px var(--sans)", letterSpacing: ".18em", textTransform: "uppercase" }}>{tr("Tu personalidad HYPE")}</p>
              <h1 style={{ margin: "10px 0 0", font: "900 34px/1 var(--display)", letterSpacing: "-.05em" }}>{s.persona.name}</h1>
              <p style={{ margin: "12px 0 0", fontSize: 15, lineHeight: 1.45 }}>{s.persona.text}</p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10, marginTop: 14 }}>
              {[[s.rated, tr("opiniones con llamas")], [s.count, tr("títulos vistos")]].map(([n, l], i) => (
                <div key={l} className="wr-in" style={{ ...d(4 + i), padding: "16px 14px", borderRadius: 20, background: "var(--card)", border: "1px solid var(--line)" }}>
                  <div style={{ font: "900 28px var(--display)", color: "var(--fire)" }}>{n}</div>
                  <div style={{ font: "700 13px var(--sans)", marginTop: 6 }}>{l}</div>
                </div>
              ))}
            </div>
          </div>
        )}
        {page === 4 && <WrappedShare s={s} name={name} onBusy={setPaused} />}
      </div>

      {/* Toca a la izquierda para volver, a la derecha para seguir; mantén pulsado para pausar */}
      {page < 4 && (
        <>
          <button aria-label={tr("Anterior")} onClick={prev} onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)}
            style={{ position: "absolute", left: 0, top: 90, bottom: 0, width: "30%", background: "transparent", border: 0, zIndex: 2 }} />
          <button aria-label={tr("Siguiente")} onClick={next} onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)}
            style={{ position: "absolute", right: 0, top: 90, bottom: 0, width: "70%", background: "transparent", border: 0, zIndex: 2 }} />
        </>
      )}
      {page === 4 && <button aria-label={tr("Anterior")} onClick={prev} style={{ position: "absolute", left: 0, top: 90, height: 120, width: "22%", background: "transparent", border: 0, zIndex: 2 }} />}
    </div>
  );
}

const SHARE_KINDS: { k: ShareKind; label: string }[] = [{ k: "horas", label: tr("Tus horas") }, { k: "top", label: tr("Tu top 5") }, { k: "persona", label: tr("Tu personalidad") }];

function WrappedShare({ s, name, onBusy }: { s: ReturnType<typeof wrappedStats>; name: string; onBusy: (b: boolean) => void }) {
  const { notify } = useHype();
  const [kind, setKind] = useState<ShareKind>("horas");
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true, made: string | null = null;
    setBlob(null);
    drawShare({ year: s.year, name, hours: s.hours, count: s.count, series: s.series, movies: s.movies, genre: s.genre, genrePct: s.genrePct, persona: s.persona,
      top: s.top.map(w => ({ title: w.title, poster: w.poster, rating: w.rating, type: w.type })) }, kind).then(b => {
      if (!alive || !b) return;
      made = URL.createObjectURL(b);
      setBlob(b); setUrl(made);
    });
    return () => { alive = false; if (made) URL.revokeObjectURL(made); };
  }, [kind, s, name]);

  const share = async () => {
    if (!blob) return;
    onBusy(true);
    const r = await shareImage(blob, s.year);
    onBusy(false);
    if (r === "downloaded") notify({ title: tr("Imagen guardada"), text: tr("Súbela a tus historias cuando quieras.") });
  };

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0, paddingTop: 14 }}>
      <h1 className="wr-in" style={{ ...d(0), margin: 0, font: "800 22px var(--display)", letterSpacing: "-.04em" }}>{tr("Comparte tu año")}</h1>
      <p className="muted wr-in" style={{ ...d(1), margin: "6px 0 12px", fontSize: 13.5 }}>{tr("Se comparte como foto en formato historia. Elige cuál:")}</p>
      <div className="wr-in" role="group" aria-label={tr("Elige la imagen")} style={{ ...d(2), display: "flex", gap: 6, marginBottom: 12 }}>
        {SHARE_KINDS.map(o => <button key={o.k} className={`tap chip${kind === o.k ? " on" : ""}`} aria-pressed={kind === o.k} onClick={() => setKind(o.k)} style={{ padding: "7px 11px", fontSize: 12.5 }}>{o.label}</button>)}
      </div>
      <div className="wr-pop" style={{ ...d(3), flex: 1, minHeight: 0, display: "grid", placeItems: "center" }}>
        {url && blob ? <img src={url} alt={tr("Vista previa de la imagen que vas a compartir")} style={{ height: "100%", maxHeight: 420, maxWidth: "100%", aspectRatio: "9 / 16", objectFit: "contain", borderRadius: 18, boxShadow: "0 18px 40px rgba(0,0,0,.5)" }} />
          : <div className="skel" style={{ height: "100%", maxHeight: 420, aspectRatio: "9 / 16", borderRadius: 18 }} />}
      </div>
      <button className="tap btn primary wr-in" onClick={share} disabled={!blob} style={{ ...d(5), marginTop: 14 }}>{tr("Compartir imagen")}</button>
      <p className="muted" style={{ textAlign: "center", fontSize: 12, margin: "8px 0 0" }}>{tr("Instagram, WhatsApp, TikTok… o «Guardar imagen» para tenerla en tus fotos.")}</p>
    </div>
  );
}

// ─── Tu match ────────────────────────────────────────────────────────────────

type Candidate = { user_id: string; name: string; hue: number; score: number; shared: { title: string; poster: string | null }[] };

export function Match() {
  const { cloud, user, publicName, avatar } = useHype();
  const [list, setList] = useState<Candidate[] | null>(null);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!cloud || !user || !publicName) return;
    cloud.rpc("match_candidates").then(({ data, error }) => setList(error ? [] : (data as Candidate[]) ?? []));
  }, [cloud, user, publicName]);

  if (!cloud || !user) return <div className="screen"><Header back title={tr("Tu match")} /><NeedAccount what={tr("Para encontrar gente con tus mismos gustos, crea una cuenta o entra en la tuya.")} /></div>;
  if (!publicName) return <div className="screen"><Header back title={tr("Tu match")} /><NameSetup /></div>;
  const c = list && list.length ? list[i % list.length] : null;


  return (
    <div className="screen" style={{ background: "radial-gradient(380px 320px at 50% 18%, rgba(255,90,31,.3), transparent 70%), var(--bg)" }}>
      <Header back title={tr("Tu match")} right={list && list.length > 1 ? <span className="chip" style={{ fontSize: 12 }}>{tr("{0} de {1}", (i % list.length) + 1, list.length)}</span> : undefined} />
      {list === null ? <div className="pad"><div className="skel" style={{ height: 300, borderRadius: 24 }} /></div> : !c ? (
        <div style={{ flex: 1, display: "grid", placeItems: "center", padding: "0 32px 40px", textAlign: "center" }}>
          <div>
            <div className="h2" style={{ fontSize: 20 }}>{tr("Aún no hay nadie con tus gustos")}</div>
            <p className="muted" style={{ fontSize: 14, margin: "10px 0 0" }}>{tr("Marca lo que ves, ponle llamas y guarda cosas en tu radar. Cuanto más uses HYPE, mejores matches.")}</p>
          </div>
        </div>
      ) : (
        <>
          <div className="scroll pad" style={{ paddingBottom: 14 }}>
            <div style={{ display: "flex", justifyContent: "center", alignItems: "center", marginTop: 12, position: "relative", height: 120 }}>
              <span style={{ marginRight: -18, border: "4px solid var(--bg)", borderRadius: "50%" }}><Avatar name={publicName} hue={[...publicName].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 360} src={avatar} size={104} /></span>
              <span style={{ border: "4px solid var(--bg)", borderRadius: "50%" }}><Avatar name={c.name} hue={c.hue} size={104} /></span>
              <span style={{ position: "absolute", bottom: -4, left: "50%", transform: "translateX(-50%)", width: 44, height: 44, borderRadius: "50%", background: "var(--flash)", display: "grid", placeItems: "center", border: "4px solid var(--bg)" }}>
                <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden><path d={FLAME} fill="#e94a0e" /></svg>
              </span>
            </div>
            <div style={{ textAlign: "center", marginTop: 22 }}>
              <div style={{ font: "900 46px/1 var(--display)", letterSpacing: "-.06em", color: "var(--fire)" }}>{c.shared.length}</div>
              <div className="label" style={{ marginTop: 6 }}>{c.shared.length === 1 ? tr("cosa en común") : tr("cosas en común")}</div>
              <div style={{ font: "800 22px var(--display)", letterSpacing: "-.03em", marginTop: 14 }}>{c.name}</div>
            </div>
            <div style={{ marginTop: 20, padding: 16, borderRadius: 22, background: "var(--card)", border: "1px solid var(--line)" }}>
              <div className="label">{tr("Os ha dado hype lo mismo")}</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginTop: 12 }}>
                {c.shared.slice(0, 3).map(s => (
                  <span key={s.title} style={{ minWidth: 0 }}>
                    <Poster m={{ id: 0, title: s.title, poster: s.poster }} width={90} />
                    <span style={{ display: "block", font: "700 11.5px var(--sans)", marginTop: 6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.title}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr", gap: 10, padding: "10px 20px 14px", flexShrink: 0 }}>
            <button className="tap btn ghost" onClick={() => setI(n => n + 1)} disabled={list!.length < 2}>{tr("Otra persona")}</button>
            <FollowButton id={c.user_id} big />
          </div>
        </>
      )}
    </div>
  );
}

// ─── Amigos ──────────────────────────────────────────────────────────────────

type FeedItem = { id: number; user_id: string; title: string; poster: string | null; tmdb_id: number; media_type: "movie" | "tv"; rating: number; updated_at: string };
type Plan = { tmdb_id: number; media_type: "movie" | "tv"; title: string; poster: string | null; friends: string[] };

export function Amigos() {
  const { cloud, user, publicName, following, go, open, notify, openUser } = useHype();
  const [q, setQ] = useKeep("amigos:q", "");
  const found = usePeopleSearch(q);
  const searching = q.trim().length >= 2;
  const [people, setPeople] = useState<{ id: string; name: string; hue: number; avatar?: string | null }[]>([]);
  const [feed, setFeed] = useState<FeedItem[] | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);

  useEffect(() => {
    if (!cloud || !user || !publicName) return;
    (async () => {
      if (!following.length) { setPeople([]); setFeed([]); setPlans([]); return; }
      const [{ data: p }, { data: f }, { data: pl }] = await Promise.all([
        loadFriends(cloud, following).then(data => ({ data })),
        cloud.from("watched").select("id,user_id,title,poster,tmdb_id,media_type,rating,updated_at").in("user_id", following).not("rating", "is", null).order("updated_at", { ascending: false }).limit(20),
        cloud.rpc("friends_plans"),
      ]);
      setPeople((p as any[]) ?? []); setFeed((f as FeedItem[]) ?? []); setPlans((pl as Plan[]) ?? []);
    })().catch(() => setFeed([]));
  }, [cloud, user, publicName, following]);

  const invite = async () => {
    const url = `${location.origin}/app?amigo=${user!.id}`;
    const text = tr("{0} te invita a HYPE: guardas las series y pelis que te dan hype y te avisa cuando llegan a tus plataformas. Abre el enlace y nos seguimos.", publicName ?? "Te");
    try {
      if (navigator.share) await navigator.share({ title: "HYPE", text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); notify({ title: tr("Enlace copiado"), text: tr("Pégalo en el grupo de tu cuadrilla.") }); }
    } catch { /* cancelado */ }
  };

  if (!cloud || !user) return <div className="screen"><Header back title={tr("Amigos")} /><NeedAccount what={tr("Para seguir a tus amigos y ver qué están viendo, crea una cuenta o entra en la tuya.")} /></div>;
  if (!publicName) return <div className="screen"><Header back title={tr("Amigos")} /><NameSetup /></div>;
  const nameOf = (id: string) => people.find(p => p.id === id);

  return (
    <div className="screen">
      <Header back title={tr("Amigos")} />
      <div className="pad" style={{ flexShrink: 0, marginBottom: 12 }}><SearchBox value={q} onChange={setQ} placeholder={tr("Nombre o correo de tu amigo")} /></div>
      <div className="scroll" style={{ padding: "0 20px 16px", display: "grid", gap: 16, alignContent: "start" }}>
        {!searching && <FollowRequests />}
        {searching && (
          found === null ? <div className="skel" style={{ height: 120 }} /> : !found.length ? (
            <div className="muted" style={{ fontSize: 14, lineHeight: 1.5 }}>{q.includes("@") ? tr("No hay ninguna cuenta con ese correo.") : <>{tr("No hay nadie en HYPE que se llame «")}{q.trim()}{tr("». Si ya tiene cuenta, puede que aún no haya puesto su nombre:")} <b style={{ color: "var(--ink)" }}>{tr("escribe su correo exacto")}</b> {tr("o mándale tu enlace.")}</>}</div>
          ) : (
            <div>{found.map(p => {
              return <PersonRow key={p.id} p={p} right={
                <FollowButton id={p.id} isPrivate={p.is_private} />
              } />;
            })}</div>
          )
        )}
        {searching && <button className="tap btn primary" onClick={invite} style={{ fontSize: 13.5 }}>{tr("Invitar a alguien que no está")}</button>}
        {!searching && people.length > 0 && (
          <div style={{ display: "flex", gap: 12, overflowX: "auto", paddingBottom: 2 }}>
            {people.map(p => (
              <button key={p.id} className="tap" onClick={() => openUser(p.id)} aria-label={tr("Ver el perfil de {0}", p.name)} style={{ display: "grid", justifyItems: "center", gap: 6, width: 58, flexShrink: 0 }}>
                <span style={{ padding: 3, borderRadius: "50%", background: "var(--flame)" }}><span style={{ display: "block", border: "3px solid var(--bg)", borderRadius: "50%" }}><Avatar name={p.name} hue={p.hue} src={p.avatar} size={46} /></span></span>
                <span style={{ font: "700 11.5px var(--sans)", color: "var(--mid)", maxWidth: 58, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</span>
              </button>
            ))}
          </div>
        )}

        {!searching && plans.map(pl => (
          <button key={`${pl.media_type}-${pl.tmdb_id}`} className="tap" onClick={() => open({ id: pl.tmdb_id, type: pl.media_type, title: pl.title, poster: pl.poster })}
            style={{ display: "flex", gap: 14, alignItems: "center", padding: 14, borderRadius: 20, textAlign: "left", color: "var(--ink)", background: "linear-gradient(135deg, rgba(255,122,47,.22), rgba(216,31,88,.18))", border: "1px solid rgba(255,90,31,.35)" }}>
            <span style={{ width: 50, flexShrink: 0 }}><Poster m={{ id: pl.tmdb_id, title: pl.title, poster: pl.poster }} width={50} /></span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span className="label" style={{ display: "block", color: "#ffb98a" }}>{tr("Plan con")} {pl.friends.join(tr(" y "))}</span>
              <span style={{ display: "block", font: "800 15px var(--sans)", marginTop: 4 }}>«{pl.title}»</span>
              <span className="muted" style={{ display: "block", fontSize: 12.5, marginTop: 2 }}>{tr("La tenéis en el radar a la vez")}</span>
            </span>
          </button>
        ))}

        {!searching && <>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <button className="tap btn ghost" onClick={() => go("match")} style={{ fontSize: 13.5 }}>{tr("Encuentra tu match")}</button>
          <button className="tap btn primary" onClick={invite} style={{ fontSize: 13.5 }}>{tr("Invitar amigos")}</button>
        </div>
        <p className="muted" style={{ margin: "-6px 0 0", fontSize: 12, lineHeight: 1.45, textAlign: "center" }}>{tr("Quien abra tu enlace y se cree la cuenta pasará a seguirte, y tú a él.")}</p>

        <h2 className="label" style={{ margin: "6px 0 0" }}>{tr("Lo último")}</h2>
        {feed === null ? <div className="skel" style={{ height: 140 }} /> : feed.length === 0 ? (
          <div className="muted" style={{ fontSize: 14, lineHeight: 1.5 }}>
            {following.length ? tr("Tus amigos aún no han opinado nada.") : tr("Todavía no sigues a nadie. Busca tu match o invita a tu cuadrilla para ver aquí lo que ven.")}
          </div>
        ) : (
          <div>
            {feed.map(f => {
              const p = nameOf(f.user_id);
              return (
                <div key={f.id} style={{ display: "flex", gap: 12, alignItems: "center", padding: "12px 0", borderTop: "1px solid var(--line)" }}>
                  <button className="tap" onClick={() => openUser(f.user_id)} aria-label={tr("Ver el perfil de {0}", p?.name ?? "")}><Avatar name={p?.name ?? "?"} hue={p?.hue ?? 20} src={p?.avatar} size={36} /></button>
                  <button className="tap" onClick={() => open({ id: f.tmdb_id, type: f.media_type, title: f.title, poster: f.poster })} style={{ flex: 1, minWidth: 0, display: "flex", gap: 12, alignItems: "center", textAlign: "left", color: "var(--ink)" }}>
                    <span style={{ flex: 1, minWidth: 0, fontSize: 13.5, lineHeight: 1.4 }}>
                      <b>{p?.name ?? tr("Alguien")}</b> {f.rating === 1 ? tr("le ha dado 1 llama a") : tr("le ha dado {0} llamas a", f.rating)} <b>{f.title}</b>
                      <span className="muted" style={{ display: "block", fontSize: 12 }}>{ago(f.updated_at)}</span>
                    </span>
                    <span style={{ width: 34, flexShrink: 0 }}><Poster m={{ id: f.tmdb_id, title: f.title, poster: f.poster }} width={34} /></span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
        </>}
      </div>
    </div>
  );
}

// ─── Top 10 de la gente (en el inicio) ───────────────────────────────────────

type TopRow = { tmdb_id: number; title: string; year: string | null; poster: string | null; score: number; votes: number };

export function TopHype() {
  const { cloud, user, open, showcase } = useHype();
  const [type, setType] = useKeep<"movie" | "tv">("top:type", "movie");
  const [data, setData] = useState<Record<string, TopRow[]>>({});
  useEffect(() => {
    if (!cloud || !user || showcase) return;
    Promise.all((["movie", "tv"] as const).map(t => cloud.rpc("hype_top", { p_type: t, p_limit: 10 })))
      .then(([a, b]) => {
        const movie = (a.data as TopRow[]) ?? [], tv = (b.data as TopRow[]) ?? [];
        setData({ movie, tv });
        if (!movie.length && tv.length) setType("tv");
      })
      .catch(() => setData({ movie: [], tv: [] }));
  }, [cloud, user, showcase]);
  if (!cloud || !user || showcase) return null;
  const movie = data.movie ?? [], tv = data.tv ?? [];
  if (data.movie && !movie.length && !tv.length) return null;
  const list = type === "movie" ? movie : tv;
  return (
    <section style={{ marginBottom: 26 }}>
      <div className="pad" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 12 }}>
        <h2 className="h2" style={{ margin: 0 }}>{tr("Top 10 HYPE")}</h2>
        <div role="group" aria-label={tr("Pelis o series")} style={{ display: "flex", gap: 6 }}>
          {([["movie", tr("Pelis")], ["tv", tr("Series")]] as const).map(([k, l]) => <button key={k} className={`tap chip${type === k ? " on" : ""}`} aria-pressed={type === k} onClick={() => setType(k)} style={{ padding: "7px 12px", fontSize: 12.5 }}>{l}</button>)}
        </div>
      </div>
      <div className="muted pad" style={{ fontSize: 12.5, marginTop: -6, marginBottom: 12 }}>{tr("Según las notas de la gente de HYPE")}</div>
      {!data.movie ? <SkelTop /> : list.length === 0 ? (
        <div className="pad muted" style={{ fontSize: 13.5 }}>{tr("Aún no hay")} {type === "movie" ? "pelis" : "series"} {tr("con nota. ¡Marca lo que ves y puntúalo!")}</div>
      ) : (
        <div className="hrow" style={{ gap: 6 }}>
          {list.map((r, i) => (
            <button key={r.tmdb_id} className="tap" onClick={() => open({ id: r.tmdb_id, type, title: r.title, year: r.year ?? undefined, poster: r.poster })}
              style={{ display: "flex", alignItems: "flex-end", flexShrink: 0, color: "var(--ink)", textAlign: "left" }} aria-label={tr("{0}. {1}, {2} sobre 10", i + 1, r.title, String(r.score).replace(".", ","))}>
              <span aria-hidden style={{ font: "900 88px/0.8 var(--display)", letterSpacing: "-.08em", color: "transparent", WebkitTextStroke: "2px rgba(255,243,236,.35)", marginRight: -14, zIndex: 0 }}>{i + 1}</span>
              <span style={{ width: 104, position: "relative", zIndex: 1 }}>
                <Poster m={{ id: r.tmdb_id, title: r.title, poster: r.poster }} width={104} />
                <span style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 6, font: "800 12px var(--sans)" }}>
                  <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden><path d={FLAME} fill="var(--fire)" /></svg>
                  {Number(r.score).toFixed(1)}
                  <span className="muted" style={{ fontWeight: 600 }}>· {r.votes}</span>
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
function SkelTop() {
  return <div className="hrow">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="skel" style={{ width: 120, aspectRatio: "2 / 3", flexShrink: 0 }} />)}</div>;
}

/** Nota media de la gente de HYPE sobre 10 */
export function useHypeScore(m: { id: number; type: "movie" | "tv" } | null, refresh: number) {
  const { cloud, user, showcase } = useHype();
  const [s, setS] = useState<{ score: number; votes: number } | null>(null);
  useEffect(() => {
    setS(null);
    if (!cloud || !user || !m || showcase) return;
    cloud.rpc("hype_score", { p_type: m.type, p_id: m.id }).then(({ data }) => {
      const row = Array.isArray(data) ? data[0] : data;
      setS(row && row.votes ? { score: Number(row.score), votes: row.votes } : null);
    });
  }, [cloud, user, m?.id, m?.type, refresh, showcase]); // eslint-disable-line react-hooks/exhaustive-deps
  return s;
}
