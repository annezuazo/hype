import { tr } from "../i18n";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useHype } from "../store";
import { I } from "./ui";
import { Avatar } from "../screens/Social";

export type Person = { id: string; name: string; hue: number; avatar?: string | null; is_private?: boolean };

/** Busca gente de HYPE por su nombre (sin contarte a ti) */
export function usePeopleSearch(q: string) {
  const { cloud, user } = useHype();
  const [res, setRes] = useState<Person[] | null>(null);
  const seq = useRef(0);
  useEffect(() => {
    const raw = q.trim();
    const query = raw.replace(/[%_,()]/g, "");
    if (!cloud || !user || query.length < 2) { setRes(null); return; }
    const n = ++seq.current;
    const t = setTimeout(async () => {
      // Con un correo exacto le encontramos aunque aún no haya puesto su nombre
      if (raw.includes("@")) {
        const { data } = await cloud.rpc("find_user_by_email", { e: raw });
        if (n === seq.current) setRes(((data as Person[]) ?? []).map(p => ({ ...p, avatar: p.avatar ?? null })));
        return;
      }
      // Sin importar tildes ni mayúsculas (si está el SQL); si no, la búsqueda de siempre
      const r = await cloud.rpc("search_people", { q: query });
      if (!r.error) { if (n === seq.current) setRes((r.data as Person[]) ?? []); return; }
      const { data } = await cloud.from("public_profiles").select("*").ilike("name", `%${query}%`).neq("id", user.id).order("name").limit(20);
      if (n === seq.current) setRes((data as Person[]) ?? []);
    }, 280);
    return () => clearTimeout(t);
  }, [q, cloud, user]);
  return res;
}

/** Tus amigos (a quien sigues), con nombre y foto */
/** La gente que sigues, también la que aún no ha puesto nombre (my_friends en buscar-amigos.sql) */
export async function loadFriends(cloud: NonNullable<ReturnType<typeof useHype>["cloud"]>, following: string[]): Promise<Person[]> {
  const { data, error } = await cloud.rpc("my_friends");
  if (!error && Array.isArray(data)) return (data as Person[]).filter(p => following.includes(p.id));
  const { data: ps } = await cloud.from("public_profiles").select("*").in("id", following).order("name");
  return (ps as Person[]) ?? [];
}

export function useFriends() {
  const { cloud, following } = useHype();
  const [list, setList] = useState<Person[] | null>(null);
  useEffect(() => {
    if (!cloud) return;
    if (!following.length) { setList([]); return; }
    loadFriends(cloud, following).then(setList);
  }, [cloud, following]);
  return list;
}

export function SearchBox({ value, onChange, placeholder, autoFocus }: { value: string; onChange: (v: string) => void; placeholder: string; autoFocus?: boolean }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", borderRadius: 16, background: "var(--card)", border: "1px solid var(--line)" }}>
      <span style={{ width: 18, height: 18, display: "grid", color: "var(--low)" }}>{I.search}</span>
      <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} autoFocus={autoFocus} enterKeyHint="search"
        style={{ flex: 1, minWidth: 0, background: "transparent", border: 0, outline: "none", fontSize: 16, color: "var(--ink)" }} />
      {value && <button type="button" className="tap" onClick={() => onChange("")} aria-label={tr("Borrar")} style={{ width: 18, height: 18, display: "grid", color: "var(--low)" }}>{I.close}</button>}
    </div>
  );
}

export function PersonRow({ p, right, sub, noOpen }: { p: Person; right?: ReactNode; sub?: string; noOpen?: boolean }) {
  const { openUser } = useHype();
  const inner = (
    <>
      <Avatar name={p.name} hue={p.hue} src={p.avatar} size={38} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", font: "800 14.5px var(--sans)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</span>
        {sub && <span className="muted" style={{ display: "block", fontSize: 12 }}>{sub}</span>}
      </span>
    </>
  );
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 56, borderBottom: "1px solid var(--line)" }}>
      {noOpen ? inner : <button className="tap" onClick={() => openUser(p.id)} aria-label={tr("Ver el perfil de {0}", p.name)} style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 12, color: "var(--ink)", textAlign: "left", minHeight: 56 }}>{inner}</button>}
      {right}
    </div>
  );
}

/** Seguir · Siguiendo ✓ · Pedir seguirle · Solicitud enviada (perfiles privados) */
export function FollowButton({ id, isPrivate, big, small }: { id: string; isPrivate?: boolean; big?: boolean; small?: boolean }) {
  const { following, sentRequests, follow, unfollow, cancelRequest, notify, user } = useHype();
  const [busy, setBusy] = useState(false);
  if (!user || id === user.id) return null;
  const on = following.includes(id), asked = !on && sentRequests.includes(id);
  const label = on ? tr("Siguiendo ✓") : asked ? (big ? tr("Solicitud enviada · Cancelar") : tr("Solicitado")) : isPrivate ? (big ? tr("Pedir seguirle") : tr("Pedir")) : tr("Seguir");
  const act = async () => {
    if (busy) return;
    setBusy(true);
    if (on) await unfollow(id);
    else if (asked) await cancelRequest(id);
    else {
      const r = await follow(id);
      if (r === "requested") notify({ title: tr("Solicitud enviada"), text: tr("Te avisamos al móvil en cuanto la acepte.") });
      else if (!r) notify({ title: tr("No se ha podido"), text: tr("Prueba otra vez.") });
    }
    setBusy(false);
  };
  const filled = !on && !asked;
  if (big) return <button className={`tap btn ${filled ? "primary" : "ghost"}`} onClick={act} disabled={busy} style={{ minHeight: 48 }}>{label}</button>;
  return (
    <button className="tap" onClick={act} disabled={busy} aria-pressed={on}
      style={{ flexShrink: 0, minHeight: small ? 32 : 34, padding: "0 14px", borderRadius: 999, font: "800 12.5px var(--sans)", whiteSpace: "nowrap", background: filled ? "var(--ink)" : "transparent", color: filled ? "var(--bg)" : "var(--ink)", border: filled ? 0 : "1px solid var(--line)" }}>{label}</button>
  );
}

/** Hoja que sube desde abajo */
export function Sheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={title} onClick={onClose} style={{ position: "absolute", inset: 0, zIndex: 45, background: "rgba(8,5,4,.6)", display: "flex", alignItems: "flex-end" }}>
      <div className="sheet-in" onClick={e => e.stopPropagation()} style={{ width: "100%", height: "82%", display: "flex", flexDirection: "column", borderRadius: "26px 26px 0 0", background: "#21150f", boxSizing: "border-box" }}>
        <div style={{ padding: "10px 20px 0", flexShrink: 0 }}>
          <span aria-hidden style={{ display: "block", width: 40, height: 5, borderRadius: 3, background: "rgba(255,243,236,.2)", margin: "0 auto 12px" }} />
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <h2 className="h2" style={{ fontSize: 18, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</h2>
            <button className="tap icon-btn" onClick={onClose} aria-label={tr("Cerrar")} style={{ border: 0, flexShrink: 0 }}>{I.close}</button>
          </div>
        </div>
        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "10px 20px" }}>{children}</div>
        {footer && <div style={{ flexShrink: 0, padding: "10px 20px calc(16px + env(safe-area-inset-bottom))", borderTop: "1px solid var(--line)" }}>{footer}</div>}
      </div>
    </div>
  );
}

/** Elegir gente: primero tus amigos, y con el buscador, cualquiera de HYPE */
export function PeoplePicker({ title, exclude = [], multi, confirmLabel, onDone, onClose, emptyFriends }: {
  title: string; exclude?: string[]; multi?: boolean; confirmLabel: string;
  onDone: (people: Person[]) => void | Promise<void>; onClose: () => void; emptyFriends?: string;
}) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Person[]>([]);
  const [busy, setBusy] = useState(false);
  const friends = useFriends();
  const found = usePeopleSearch(q);
  const list = (q.trim().length >= 2 ? found : friends)?.filter(p => !exclude.includes(p.id)) ?? null;
  const on = (p: Person) => sel.some(x => x.id === p.id);
  const toggle = (p: Person) => setSel(s => (on(p) ? s.filter(x => x.id !== p.id) : multi ? [...s, p] : [p]));
  const done = async () => { if (!sel.length || busy) return; setBusy(true); await onDone(sel); setBusy(false); };

  return (
    <Sheet title={title} onClose={onClose} footer={
      <button className="tap btn primary" onClick={done} disabled={!sel.length || busy} style={{ opacity: sel.length ? 1 : 0.5 }}>
        {busy ? tr("Un momento…") : sel.length > 1 ? `${confirmLabel} (${sel.length})` : confirmLabel}
      </button>
    }>
      <SearchBox value={q} onChange={setQ} placeholder={tr("Nombre o correo…")} />
      <div className="label" style={{ margin: "16px 0 4px" }}>{q.trim().length >= 2 ? tr("En HYPE") : tr("Tus amigos")}</div>
      {list === null ? (q.trim().length >= 2 ? <div className="skel" style={{ height: 120 }} /> : <div className="skel" style={{ height: 120 }} />)
        : !list.length ? <div className="muted" style={{ fontSize: 14, padding: "16px 0", lineHeight: 1.5 }}>{q.trim().length >= 2 ? (q.includes("@") ? tr("No hay ninguna cuenta con ese correo.") : tr("No hay nadie que se llame «{0}». Prueba con su correo exacto.", q.trim())) : emptyFriends ?? tr("Aún no sigues a nadie. Busca a tus amigos por su nombre o su correo.")}</div>
        : list.map(p => (
          <button key={p.id} className="tap" onClick={() => toggle(p)} aria-pressed={on(p)} style={{ display: "block", width: "100%", textAlign: "left", color: "var(--ink)" }}>
            <PersonRow p={p} right={
              <span aria-hidden style={{ width: 26, height: 26, borderRadius: "50%", display: "grid", placeItems: "center", background: on(p) ? "var(--flash)" : "transparent", border: on(p) ? 0 : "2px solid var(--line)", color: "var(--on-flash)", font: "900 13px var(--sans)" }}>{on(p) ? "✓" : ""}</span>
            } />
          </button>
        ))}
    </Sheet>
  );
}
