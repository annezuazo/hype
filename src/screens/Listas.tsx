import { tr } from "../i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { search, trending, whereToWatch } from "../api";
import { useHype, useKeep } from "../store";
import type { Media, Provider } from "../types";
import { Header, I, Poster, ProviderBadge } from "../components/ui";
import { Avatar, Circle } from "./Social";
import { PeoplePicker, SearchBox, Sheet } from "../components/People";

/** Fila que se desliza a la izquierda para dejar ver «Borrar» (o «Salir»). Deslizar del todo la borra. */
function SwipeRow({ label, onDelete, children }: { label: string; onDelete: () => void; children: React.ReactNode }) {
  const [dx, setDx] = useState(0);
  const [open, setOpen] = useState(false);
  const [gone, setGone] = useState(false);
  const st = useRef<{ x: number; y: number; base: number; horiz: boolean | null } | null>(null);
  const moved = useRef(false);
  const W = 96;
  const finish = () => {
    if (!st.current) return;
    const d = dx; st.current = null;
    if (d < -220) { setGone(true); setDx(-600); setTimeout(onDelete, 200); return; }
    const o = d < -W / 2; setOpen(o); setDx(o ? -W : 0);
  };
  return (
    <div style={{ position: "relative", borderRadius: 20, overflow: "hidden", transition: gone ? "opacity .2s" : undefined, opacity: gone ? 0 : 1 }}>
      <button className="tap" onClick={() => { setGone(true); setDx(-600); setTimeout(onDelete, 200); }} aria-label={label} tabIndex={open ? 0 : -1}
        style={{ position: "absolute", top: 0, bottom: 0, right: 0, width: Math.max(W, -dx), display: "grid", placeItems: "center", background: "#e11d48", color: "#fff", font: "800 12px var(--sans)" }}>
        <span style={{ display: "grid", justifyItems: "center", gap: 4 }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 7h16M10 7V4.5h4V7M6.5 7l1 13h9l1-13" /></svg>{label}
        </span>
      </button>
      <div
        onPointerDown={e => { st.current = { x: e.clientX, y: e.clientY, base: open ? -W : 0, horiz: null }; moved.current = false; }}
        onPointerMove={e => {
          const s0 = st.current; if (!s0) return;
          const mx = e.clientX - s0.x, my = e.clientY - s0.y;
          if (s0.horiz === null && (Math.abs(mx) > 8 || Math.abs(my) > 8)) { s0.horiz = Math.abs(mx) > Math.abs(my); if (s0.horiz) (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); }
          if (s0.horiz) { moved.current = true; setDx(Math.min(0, s0.base + mx)); }
        }}
        onPointerUp={finish} onPointerCancel={finish}
        onClickCapture={e => { if (moved.current || open) { e.stopPropagation(); e.preventDefault(); if (open && !moved.current) { setOpen(false); setDx(0); } moved.current = false; } }}
        style={{ position: "relative", transform: `translateX(${dx}px)`, transition: st.current ? "none" : "transform .22s", touchAction: "pan-y" }}>
        {children}
      </div>
    </div>
  );
}

type ListRow = { id: string; owner: string; name: string; created_at: string; list_members: { user_id: string }[]; list_items: { poster: string | null; watched: boolean; tmdb_id: number; media_type: string }[] };
type Item = { id: number; list_id: string; tmdb_id: number; media_type: "movie" | "tv"; title: string; year: string | null; poster: string | null; added_by: string | null; added_at: string; watched: boolean };
type Person = { id: string; name: string; hue: number; avatar?: string | null };

const MISSING = tr("Falta un paso en la base de datos: pega listas.sql en Supabase.");
const inviteUrl = (id: string) => `${location.origin}/app?lista=${id}`;

function NoAccount() {
  const { tab } = useHype();
  return (
    <div style={{ flex: 1, display: "grid", placeItems: "center", padding: "0 32px 40px", textAlign: "center" }}>
      <div>
        <div className="h2" style={{ fontSize: 20 }}>{tr("Necesitas una cuenta")}</div>
        <p className="muted" style={{ fontSize: 14, margin: "10px 0 20px" }}>{tr("Las listas se guardan en tu cuenta para poder compartirlas.")}</p>
        <button className="tap btn ghost" onClick={() => tab("ajustes")}>{tr("Ir a «Tú»")}</button>
      </div>
    </div>
  );
}

async function people(cloud: NonNullable<ReturnType<typeof useHype>["cloud"]>, ids: string[]): Promise<Map<string, Person>> {
  if (!ids.length) return new Map();
  const { data } = await cloud.from("public_profiles").select("*").in("id", ids);
  return new Map((data ?? []).map((p: any) => [p.id, p as Person]));
}

const withWho = (members: string[], me: string, P: Map<string, Person>) => {
  const others = members.filter(m => m !== me).map(m => P.get(m)?.name ?? "alguien");
  if (!others.length) return tr("Solo tú");
  if (others.length === 1) return tr("Compartida con {0}", others[0]);
  if (others.length === 2) return tr("Compartida con {0} y {1}", others[0], others[1]);
  return tr("Compartida con {0} y {1} más", others[0], others.length - 1);
};

async function share(id: string, name: string, notify: ReturnType<typeof useHype>["notify"]) {
  const text = tr("Únete a mi lista «{0}» en HYPE y añadid lo que queráis ver juntos.", name);
  try {
    if (navigator.share) await navigator.share({ title: name, text, url: inviteUrl(id) });
    else { await navigator.clipboard.writeText(`${text} ${inviteUrl(id)}`); notify({ title: tr("Enlace copiado"), text: tr("Pégalo en WhatsApp o donde quieras.") }); }
  } catch { /* cancelado */ }
}

// ─── Tus listas ─────────────────────────────────────────────────────────────

export function Listas() {
  const { cloud, user, go, setListId, notify } = useHype();
  const [lists, setLists] = useState<ListRow[] | null>(null);
  const [P, setP] = useState<Map<string, Person>>(new Map());
  const [error, setError] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");

  const load = useCallback(async () => {
    if (!cloud) return;
    const { data, error: e } = await cloud.from("lists").select("*, list_members(user_id), list_items(poster, watched, tmdb_id, media_type)").order("created_at", { ascending: false });
    if (e) { setError(true); setLists([]); return; }
    setLists((data ?? []) as ListRow[]);
    setP(await people(cloud, [...new Set((data ?? []).flatMap((l: any) => l.list_members.map((m: any) => m.user_id)))]));
  }, [cloud]);
  useEffect(() => { load(); }, [load]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloud || !name.trim()) return;
    const { data, error: ce } = await cloud.from("lists").insert({ name: name.trim().slice(0, 40) }).select().single();
    if (ce || !data) { notify({ title: tr("No se ha podido crear"), text: ce?.code === "42P01" ? MISSING : tr("Prueba otra vez.") }); return; }
    setName(""); setCreating(false);
    setListId(data.id); go("lista");
  };

  // Borrar con «Deshacer»: se quita ya de la pantalla y se borra de verdad a los 5 s
  const [undo, setUndo] = useState<{ l: ListRow; t: number } | null>(null);
  const pendingDel = useRef<{ l: ListRow; t: number } | null>(null);
  const reallyDelete = useCallback(async (l: ListRow) => {
    if (!cloud || !user) return;
    const { error: de } = l.owner === user.id ? await cloud.from("lists").delete().eq("id", l.id) : await cloud.from("list_members").delete().eq("list_id", l.id).eq("user_id", user.id);
    if (de) { notify({ title: tr("No se ha podido borrar"), text: tr("Prueba otra vez.") }); load(); }
  }, [cloud, user, notify, load]);
  useEffect(() => () => { const p = pendingDel.current; if (p) { clearTimeout(p.t); reallyDelete(p.l); } }, [reallyDelete]);
  const drop = (l: ListRow) => {
    const prev = pendingDel.current; if (prev) { clearTimeout(prev.t); reallyDelete(prev.l); }
    setLists(ls => (ls ?? []).filter(x => x.id !== l.id));
    const t = window.setTimeout(() => { pendingDel.current = null; setUndo(null); reallyDelete(l); }, 5000);
    pendingDel.current = { l, t }; setUndo({ l, t });
  };
  const restore = () => {
    const p = pendingDel.current; if (!p) return;
    clearTimeout(p.t); pendingDel.current = null; setUndo(null);
    setLists(ls => [p.l, ...(ls ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at)));
  };

  if (!cloud || !user) return <div className="screen"><Header back title={tr("Tus listas")} /><NoAccount /></div>;

  return (
    <div className="screen">
      <Header back title={tr("Tus listas")} right={<button className="tap" onClick={() => setCreating(c => !c)} style={{ minHeight: 40, padding: "0 14px", borderRadius: 999, background: "var(--flame-deep)", color: "#fff", font: "800 13px var(--sans)" }}>{tr("+ Nueva")}</button>} />
      <div className="scroll" style={{ padding: "0 20px 24px" }}>
        {creating && (
          <form onSubmit={create} style={{ display: "flex", gap: 8, marginBottom: 16 }}>
            <input autoFocus value={name} onChange={e => setName(e.target.value)} maxLength={40} placeholder={tr("Ej.: Para ver con Jon")} aria-label={tr("Nombre de la lista")}
              style={{ flex: 1, minWidth: 0, padding: "12px 14px", borderRadius: 14, background: "var(--card)", border: "1px solid var(--line)", color: "var(--ink)", fontSize: 16, outline: "none" }} />
            <button type="submit" className="tap" disabled={!name.trim()} style={{ padding: "0 16px", borderRadius: 14, background: "var(--ink)", color: "var(--bg)", font: "800 13.5px var(--sans)", opacity: name.trim() ? 1 : 0.5 }}>{tr("Crear")}</button>
          </form>
        )}
        {error ? <div className="muted" style={{ padding: "30px 10px", textAlign: "center", fontSize: 14 }}>{MISSING}</div>
          : lists === null ? <div style={{ display: "grid", gap: 10 }}>{[0, 1, 2].map(i => <div key={i} className="skel" style={{ height: 92 }} />)}</div>
          : !lists.length ? (
            <div style={{ textAlign: "center", padding: "40px 16px" }}>
              <div className="h2" style={{ fontSize: 18 }}>{tr("Aún no tienes listas")}</div>
              <p className="muted" style={{ fontSize: 14, lineHeight: 1.5, margin: "8px 0 18px" }}>{tr("Haz una para lo que queréis ver en pareja, con la cuadrilla o para tus pendientes. Las compartidas las editáis entre todos.")}</p>
              <button className="tap btn primary" onClick={() => setCreating(true)}>{tr("Crear mi primera lista")}</button>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {lists.map(l => {
                const pending = l.list_items.filter(i => !i.watched);
                const mine = l.owner === user.id;
                return (
                  <SwipeRow key={l.id} label={mine ? tr("Borrar") : tr("Salir")} onDelete={() => drop(l)}>
                  <button className="tap" onClick={() => { setListId(l.id); go("lista"); }}
                    style={{ display: "flex", alignItems: "center", gap: 14, width: "100%", padding: 14, borderRadius: 20, background: "var(--card)", border: "1px solid var(--line)", color: "var(--ink)", textAlign: "left" }}>
                    <span style={{ position: "relative", width: 64, height: 72, flexShrink: 0 }}>
                      {[2, 1, 0].map(k => {
                        const it = l.list_items[k];
                        return <span key={k} style={{ position: "absolute", left: k * 10, top: k * 3, width: 44, transform: `rotate(${(k - 1) * 5}deg)`, boxShadow: "0 6px 14px rgba(0,0,0,.4)", borderRadius: 8 }}>
                          {it ? <Poster m={{ id: it.tmdb_id, title: "", poster: it.poster }} width={44} /> : <span style={{ display: "block", width: 44, height: 66, borderRadius: 8, background: "var(--raised)" }} />}
                        </span>;
                      })}
                    </span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: "block", font: "800 16px var(--display)", letterSpacing: "-.02em" }}>{l.name}</span>
                      <span className="muted" style={{ display: "block", fontSize: 12.5, marginTop: 4 }}>{l.list_items.length} {tr("título")}{l.list_items.length === 1 ? "" : "s"}{pending.length !== l.list_items.length ? tr(" · {0} pendientes", pending.length) : ""}</span>
                      <span style={{ display: "block", fontSize: 12.5, marginTop: 2, color: l.list_members.length > 1 ? "var(--fire-2)" : "var(--low)", fontWeight: 700 }}>{withWho(l.list_members.map(m => m.user_id), user.id, P)}</span>
                    </span>
                    <span style={{ width: 16, height: 16, display: "grid", color: "var(--low)", transform: "rotate(180deg)" }}>{I.back}</span>
                  </button>
                  </SwipeRow>
                );
              })}
            </div>
          )}
        <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.5, textAlign: "center", margin: "20px 0 0" }}>{tr("Desde cualquier ficha: «+ Añadir a una lista».")}{lists?.length ? <><br />{tr("Desliza una lista a la izquierda para borrarla.")}</> : null}</p>
      </div>
      {undo && (
        <div role="status" className="card-in" style={{ position: "absolute", left: 16, right: 16, bottom: 16, zIndex: 30, display: "flex", alignItems: "center", gap: 12, padding: "10px 10px 10px 16px", borderRadius: 999, background: "var(--ink)", color: "var(--bg)", boxShadow: "0 14px 30px rgba(0,0,0,.45)" }}>
          <span style={{ flex: 1, minWidth: 0, font: "800 13.5px var(--sans)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{undo.l.owner === user.id ? tr("Lista borrada") : tr("Has salido de la lista")}: «{undo.l.name}»</span>
          <button className="tap" onClick={restore} style={{ flexShrink: 0, padding: "9px 14px", borderRadius: 999, background: "var(--bg)", color: "var(--ink)", font: "800 12.5px var(--sans)" }}>{tr("Deshacer")}</button>
        </div>
      )}
    </div>
  );
}

// ─── Una lista ──────────────────────────────────────────────────────────────

export function Lista() {
  const { cloud, user, listId, open, notify, back, myPlatforms, seenLocal } = useHype();
  const [list, setList] = useState<{ id: string; name: string; owner: string } | null>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [members, setMembers] = useState<string[]>([]);
  const [P, setP] = useState<Map<string, Person>>(new Map());
  const [tab, setTab] = useKeep<"pend" | "vistas">(`lista:${listId}`, "pend");
  const [where, setWhere] = useState<Record<string, Provider | null>>({});
  const [pick, setPick] = useState<number | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [adding, setAdding] = useState(false);
  const [finding, setFinding] = useState(false);

  const load = useCallback(async () => {
    if (!cloud || !listId) return;
    const [{ data: l }, { data: its }, { data: mem }] = await Promise.all([
      cloud.from("lists").select("id,name,owner").eq("id", listId).maybeSingle(),
      cloud.from("list_items").select("*").eq("list_id", listId).order("added_at", { ascending: false }),
      cloud.from("list_members").select("user_id").eq("list_id", listId),
    ]);
    setList(l ?? null); setItems((its ?? []) as Item[]);
    const ids = (mem ?? []).map((m: any) => m.user_id);
    setMembers(ids);
    setP(await people(cloud, [...new Set([...ids, ...(its ?? []).map((i: any) => i.added_by).filter(Boolean)])]));
  }, [cloud, listId]);
  useEffect(() => { load(); }, [load]);

  // En cuál de tus plataformas está cada pendiente
  useEffect(() => {
    if (!items) return;
    for (const it of items.filter(i => !i.watched).slice(0, 30)) {
      const k = `${it.media_type}-${it.tmdb_id}`;
      if (k in where) continue;
      whereToWatch(it.media_type, it.tmdb_id).then(w => setWhere(x => ({ ...x, [k]: w.stream.find(p => myPlatforms.includes(p.id)) ?? null }))).catch(() => {});
    }
  }, [items]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!cloud || !user) return <div className="screen"><Header back title={tr("Lista")} /><NoAccount /></div>;
  if (items === null) return <div className="screen"><Header back title="" /><div className="pad" style={{ display: "grid", gap: 10 }}>{[0, 1, 2].map(i => <div key={i} className="skel" style={{ height: 80 }} />)}</div></div>;
  if (!list) return <div className="screen"><Header back title={tr("Lista")} /><div className="pad muted" style={{ textAlign: "center", padding: 40 }}>{tr("Esta lista ya no existe o no estás en ella.")}</div></div>;

  const pend = items.filter(i => !i.watched), seen = items.filter(i => i.watched);
  const shown = tab === "pend" ? pend : seen;
  const mine = list.owner === user.id;

  const toggleSeen = async (it: Item) => {
    const yes = !it.watched;
    setItems(xs => xs!.map(x => (x.id === it.id ? { ...x, watched: yes } : x)));
    // La marca a todos los de la lista y se apunta en «Lo que has visto» de cada uno
    const { error } = await cloud.rpc("list_item_seen", { i: it.id, yes });
    if (error) { await cloud.from("list_items").update({ watched: yes }).eq("id", it.id); return; }
    if (yes) {
      seenLocal({ id: it.tmdb_id, type: it.media_type, title: it.title, year: it.year ?? undefined, poster: it.poster, minutes: it.media_type === "movie" ? 110 : 360 });
      notify({ title: members.length > 1 ? (members.length === 2 ? tr("Vista por los dos") : tr("Vista por los {0}", members.length)) : tr("Vista"), text: members.length > 1 ? tr("Apuntada en «Lo que has visto» de todos los de la lista.") : tr("Apuntada en «Lo que has visto».") });
    }
  };
  const remove = async (it: Item) => {
    setItems(xs => xs!.filter(x => x.id !== it.id));
    await cloud.from("list_items").delete().eq("id", it.id);
  };
  const random = () => {
    if (!pend.length) return;
    const it = pend[Math.floor(Math.random() * pend.length)];
    setTab("pend"); setPick(it.id);
    setTimeout(() => document.getElementById(`li-${it.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  };
  const leave = async (sure = false) => {
    if (!confirm && !sure) { setConfirm(true); setTimeout(() => setConfirm(false), 4000); return; }
    const { error } = mine ? await cloud.from("lists").delete().eq("id", list.id) : await cloud.from("list_members").delete().eq("list_id", list.id).eq("user_id", user.id);
    if (error) { notify({ title: tr("No se ha podido") }); return; }
    notify({ title: mine ? tr("Lista borrada") : tr("Has salido de la lista") });
    back();
  };

  return (
    <div className="screen">
      <Header back title={list.name} />
      <div className="scroll" style={{ padding: "0 20px 24px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ display: "flex" }}>
            {members.slice(0, 5).map((m, i) => { const p = P.get(m); return <span key={m} style={{ marginLeft: i ? -10 : 0, border: "2px solid var(--bg)", borderRadius: "50%" }}><Avatar name={m === user.id ? tr("Tú") : p?.name ?? "?"} hue={p?.hue ?? 20} src={p?.avatar} size={30} /></span>; })}
          </span>
          <span className="muted" style={{ fontSize: 13, flex: 1 }}>{withWho(members, user.id, P)} · {items.length} {tr("título")}{items.length === 1 ? "" : "s"}</span>
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
          <button className="tap" onClick={random} disabled={!pend.length} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 46, borderRadius: 14, background: "var(--flame-deep)", color: "#fff", font: "800 13.5px var(--sans)", opacity: pend.length ? 1 : 0.5 }}>
            <span style={{ width: 18, height: 18, display: "grid" }}>{I.dice}</span>{tr("Elegir una al azar")}
          </button>
          <button className="tap" onClick={() => share(list.id, list.name, notify)} style={{ display: "flex", alignItems: "center", gap: 7, minHeight: 46, padding: "0 14px", borderRadius: 14, border: "1px solid var(--line)", color: "var(--ink)", font: "800 13.5px var(--sans)" }}>
            <span style={{ width: 16, height: 16, display: "grid" }}>{I.share}</span>{tr("Invitar")}
          </button>
          <button className="tap" onClick={() => setAdding(true)} aria-label={tr("Buscar gente para añadir a la lista")} style={{ width: 46, height: 46, flexShrink: 0, borderRadius: 14, border: "1px solid var(--line)", color: "var(--ink)", display: "grid", placeItems: "center" }}>
            <span style={{ width: 18, height: 18, display: "grid" }}>{I.search}</span>
          </button>
        </div>

        <div role="group" aria-label={tr("Filtrar")} style={{ display: "flex", gap: 6, margin: "18px 0 6px" }}>
          <button className={`tap chip${tab === "pend" ? " on" : ""}`} aria-pressed={tab === "pend"} onClick={() => setTab("pend")}>{tr("Pendientes")} {pend.length}</button>
          <button className={`tap chip${tab === "vistas" ? " on" : ""}`} aria-pressed={tab === "vistas"} onClick={() => setTab("vistas")}>{tr("Vistas")} {seen.length}</button>
        </div>

        {!shown.length ? (
          <div className="muted" style={{ textAlign: "center", padding: "30px 10px", fontSize: 14, lineHeight: 1.5 }}>{tab === "pend" ? tr("Nada pendiente. Busca algo y, en su ficha, pulsa «+ Añadir a una lista».") : tr("Aún no habéis visto nada de esta lista.")}</div>
        ) : shown.map(it => {
          const prov = where[`${it.media_type}-${it.tmdb_id}`];
          const by = it.added_by === user.id ? "ti" : P.get(it.added_by ?? "")?.name ?? "alguien";
          const m: Media = { id: it.tmdb_id, type: it.media_type, title: it.title, year: it.year ?? undefined, poster: it.poster };
          return (
            <div key={it.id} id={`li-${it.id}`} className={pick === it.id ? "a-rise" : undefined}
              style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderTop: "1px solid var(--line)", ...(pick === it.id ? { margin: "4px -10px", padding: "10px", borderRadius: 16, border: "2px solid var(--flash)", background: "rgba(255,210,63,.08)" } : {}) }}>
              <span style={{ width: 52, flexShrink: 0 }}><Poster m={m} width={52} onClick={() => open(m)} /></span>
              <button className="tap" onClick={() => open(m)} style={{ flex: 1, minWidth: 0, textAlign: "left", color: "var(--ink)" }}>
                {pick === it.id && <span style={{ display: "block", font: "800 11px var(--sans)", color: "var(--flash)", letterSpacing: ".1em", marginBottom: 3 }}>{tr("HOY TOCA ESTA")}</span>}
                <span style={{ display: "block", font: "800 14.5px var(--sans)" }}>{it.title}</span>
                <span className="muted" style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, marginTop: 3, flexWrap: "wrap" }}>
                  {it.media_type === "movie" ? tr("Peli") : tr("Serie")}
                  {prov && <><span>·</span><ProviderBadge p={prov} size={16} />{prov.name}</>}
                  <span>{tr("· Añadida por")} {by}</span>
                </span>
              </button>
              <button className="tap" onClick={() => toggleSeen(it)} aria-pressed={it.watched} aria-label={it.watched ? tr("Marcar como pendiente") : tr("Marcar como vista")}
                style={{ minHeight: 34, padding: "0 10px", borderRadius: 999, font: "800 11.5px var(--sans)", whiteSpace: "nowrap", background: it.watched ? "var(--flash)" : "var(--raised)", color: it.watched ? "var(--on-flash)" : "var(--ink)" }}>{it.watched ? tr("Vista ✓") : tr("Vista")}</button>
              <button className="tap" onClick={() => remove(it)} aria-label={tr("Quitar {0} de la lista", it.title)} style={{ width: 30, height: 30, display: "grid", placeItems: "center", color: "var(--low)" }}><span style={{ width: 14, height: 14, display: "grid" }}>{I.close}</span></button>
            </div>
          );
        })}

        <button className="tap" onClick={() => setFinding(true)} style={{ display: "block", width: "100%", textAlign: "center", minHeight: 48, marginTop: 14, borderRadius: 16, border: "1px dashed rgba(255,243,236,.25)", color: "var(--ink)", font: "800 14px var(--sans)" }}>{tr("+ Añadir a la lista")}</button>
        {finding && <AddHere listId={list.id} listName={list.name} have={(items ?? []).map(i => `${i.media_type}-${i.tmdb_id}`)} onClose={() => { setFinding(false); load(); }} />}
        {adding && (
          <PeoplePicker title={tr("Añadir a «{0}»", list.name)} multi exclude={members} confirmLabel={tr("Añadir a la lista")} onClose={() => setAdding(false)}
            onDone={async ps => {
              const ok = (await Promise.all(ps.map(p => cloud.rpc("add_list_member", { l: list.id, u: p.id })))).every(r => !r.error && r.data);
              setAdding(false);
              notify(ok ? { title: ps.length === 1 ? tr("{0} ya está en la lista", ps[0].name) : tr("{0} personas añadidas", ps.length) } : { title: tr("No se ha podido añadir"), text: tr("Falta un paso en la base de datos: amigos-y-planes.sql.") });
              load();
            }} />
        )}
        <button className="tap" onClick={() => leave()} style={{ display: "block", width: "100%", textAlign: "center", minHeight: 44, marginTop: 18, color: "#ff8a98", font: "700 13px var(--sans)" }}>
          {confirm ? (mine ? tr("Se borrará para todos. Toca otra vez") : tr("Toca otra vez para salir")) : mine ? tr("Borrar la lista") : tr("Salir de la lista")}
        </button>
      </div>
    </div>
  );
}

/** Dentro de una lista: buscas, tocas y entra directamente en esta lista */
export function AddHere({ listId, listName, have, onClose }: { listId: string; listName: string; have: string[]; onClose: () => void }) {
  const { cloud, notify } = useHype();
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Media[] | null>(null);
  const [added, setAdded] = useState<string[]>(have);
  useEffect(() => {
    const term = q.trim();
    let ok = true;
    const t = setTimeout(() => { (term.length >= 2 ? search(term) : trending("all")).then(r => ok && setRes(r.slice(0, 30))).catch(() => ok && setRes([])); }, term ? 300 : 0);
    return () => { ok = false; clearTimeout(t); };
  }, [q]);
  const add = async (m: Media) => {
    const k = `${m.type}-${m.id}`;
    if (!cloud || added.includes(k)) return;
    setAdded(a => [...a, k]);
    const { error } = await cloud.from("list_items").insert({ list_id: listId, tmdb_id: m.id, media_type: m.type, title: m.title, year: m.year ?? null, poster: m.poster ?? null });
    if (error && error.code !== "23505") { setAdded(a => a.filter(x => x !== k)); notify({ title: tr("No se ha podido añadir"), text: tr("Prueba otra vez.") }); }
  };
  return (
    <Sheet title={tr("Añadir a «{0}»", listName)} onClose={onClose} footer={<button className="tap btn primary" onClick={onClose}>{tr("Hecho")}</button>}>
      <SearchBox value={q} onChange={setQ} placeholder={tr("Buscar una serie o peli")} />
      {!q.trim() && <div className="label" style={{ margin: "16px 0 4px" }}>{tr("Tendencias")}</div>}
      <div style={{ marginTop: 8 }}>
        {res === null ? <div className="skel" style={{ height: 160 }} /> : !res.length ? <p className="muted" style={{ fontSize: 14 }}>{tr("No hemos encontrado nada")}</p> : res.map(m => {
          const on = added.includes(`${m.type}-${m.id}`);
          return (
            <button key={`${m.type}-${m.id}`} className="tap" onClick={() => add(m)} aria-pressed={on} aria-label={on ? tr("{0} ya está en la lista", m.title) : tr("Añadir {0} a la lista", m.title)}
              style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: "8px 0", borderBottom: "1px solid var(--line)", color: "var(--ink)", textAlign: "left" }}>
              <span style={{ width: 40, flexShrink: 0 }}><Poster m={m} width={40} /></span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <b style={{ display: "block", font: "800 14px var(--sans)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.title}</b>
                <span className="muted" style={{ fontSize: 12 }}>{m.type === "movie" ? tr("Peli") : tr("Serie")}{m.year ? ` · ${m.year}` : ""}</span>
              </span>
              <span aria-hidden style={{ width: 32, height: 32, flexShrink: 0, borderRadius: "50%", display: "grid", placeItems: "center", background: on ? "var(--flash)" : "transparent", border: on ? 0 : "1px solid var(--line)", color: on ? "var(--on-flash)" : "var(--ink)", font: "900 15px var(--sans)" }}>{on ? "✓" : "+"}</span>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}

// ─── En la ficha: «+ Añadir a una lista» ────────────────────────────────────

export function AddToList({ m, circle }: { m: Media; circle?: boolean }) {
  const { cloud, user, notify, go, setListId } = useHype();
  const [open, setOpen] = useState(false);
  const [lists, setLists] = useState<{ id: string; name: string; has: boolean }[] | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    if (!cloud) return;
    const { data, error: e } = await cloud.from("lists").select("id,name,list_items(tmdb_id,media_type)").order("created_at", { ascending: false });
    if (e) { setError(true); setLists([]); return; }
    setLists((data ?? []).map((l: any) => ({ id: l.id, name: l.name, has: l.list_items.some((i: any) => i.tmdb_id === m.id && i.media_type === m.type) })));
  }, [cloud, m.id, m.type]);
  useEffect(() => { if (open) load(); }, [open, load]);

  if (!cloud || !user) return null;

  const toggle = async (l: { id: string; name: string; has: boolean }) => {
    setLists(xs => xs!.map(x => (x.id === l.id ? { ...x, has: !x.has } : x)));
    const { error: e } = l.has
      ? await cloud.from("list_items").delete().eq("list_id", l.id).eq("media_type", m.type).eq("tmdb_id", m.id)
      : await cloud.from("list_items").insert({ list_id: l.id, tmdb_id: m.id, media_type: m.type, title: m.title, year: m.year ?? null, poster: m.poster ?? null });
    if (e) { notify({ title: tr("No se ha podido") }); load(); return; }
    notify({ title: l.has ? tr("Quitada de la lista") : tr("Añadida a «{0}»", l.name), onTap: () => { setListId(l.id); go("lista"); } });
  };
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const { data, error: ce } = await cloud.from("lists").insert({ name: name.trim().slice(0, 40) }).select().single();
    if (ce || !data) { notify({ title: tr("No se ha podido crear"), text: ce?.code === "42P01" ? MISSING : undefined }); return; }
    setName("");
    await toggle({ id: data.id, name: data.name, has: false });
    load();
  };

  return (
    <>
      {circle ? <Circle label={tr("Añadir a una lista")} onClick={() => setOpen(true)}>{I.plus}</Circle> : (
        <button className="tap" onClick={() => setOpen(true)} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", minHeight: 48, marginTop: 12, borderRadius: 16, border: "1px solid var(--line)", color: "var(--ink)", font: "800 14px var(--sans)" }}>
          <span style={{ width: 16, height: 16, display: "grid" }}>{I.plus}</span>{tr("Añadir a una lista")}
        </button>
      )}
      {open && (
        <div role="dialog" aria-modal="true" aria-label={tr("Añadir a una lista")} onClick={() => setOpen(false)} style={{ position: "absolute", inset: 0, zIndex: 45, background: "rgba(8,5,4,.6)", display: "flex", alignItems: "flex-end" }}>
          <div className="sheet-in" onClick={e => e.stopPropagation()} style={{ width: "100%", maxHeight: "75%", overflow: "auto", padding: "10px 20px calc(24px + env(safe-area-inset-bottom))", borderRadius: "26px 26px 0 0", background: "#21150f", boxSizing: "border-box" }}>
            <span aria-hidden style={{ display: "block", width: 40, height: 5, borderRadius: 3, background: "rgba(255,243,236,.2)", margin: "0 auto 14px" }} />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <h2 className="h2" style={{ fontSize: 18 }}>{tr("Añadir «")}{m.title}»</h2>
              <button className="tap icon-btn" onClick={() => setOpen(false)} aria-label={tr("Cerrar")} style={{ border: 0 }}>{I.close}</button>
            </div>
            {error ? <p className="muted" style={{ fontSize: 14 }}>{MISSING}</p> : lists === null ? <div className="skel" style={{ height: 100, marginTop: 12 }} /> : (
              <div style={{ marginTop: 8 }}>
                {lists.map(l => (
                  <button key={l.id} className="tap" onClick={() => toggle(l)} aria-pressed={l.has} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 54, borderBottom: "1px solid var(--line)", color: "var(--ink)", textAlign: "left", font: "700 15px var(--sans)" }}>
                    <span aria-hidden style={{ width: 24, height: 24, borderRadius: 7, display: "grid", placeItems: "center", background: l.has ? "var(--flash)" : "transparent", border: l.has ? 0 : "2px solid var(--line)", color: "var(--on-flash)", font: "900 13px var(--sans)" }}>{l.has ? "✓" : ""}</span>
                    {l.name}
                  </button>
                ))}
              </div>
            )}
            {!error && (
              <form onSubmit={create} style={{ display: "flex", gap: 8, marginTop: 14 }}>
                <input value={name} onChange={e => setName(e.target.value)} maxLength={40} placeholder={tr("Nueva lista…")} aria-label={tr("Nombre de la nueva lista")}
                  style={{ flex: 1, minWidth: 0, padding: "12px 14px", borderRadius: 14, background: "var(--card)", border: "1px solid var(--line)", color: "var(--ink)", fontSize: 16, outline: "none" }} />
                <button type="submit" className="tap" disabled={!name.trim()} style={{ padding: "0 16px", borderRadius: 14, background: "var(--flame-deep)", color: "#fff", font: "800 13.5px var(--sans)", opacity: name.trim() ? 1 : 0.5 }}>{tr("Crear")}</button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}


// ─── En la ficha: «¿La vemos juntos?» ───────────────────────────────────────

export function PlanButton({ m }: { m: Media }) {
  const { cloud, user, proposePlan, notify } = useHype();
  const [open, setOpen] = useState(false);
  if (!cloud || !user) return null;
  return (
    <>
      <Circle label={tr("¿La vemos juntos? Proponérsela a tus amigos")} onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M21 3L10 14" /><path d="M21 3l-7 18-4-7-7-4z" /></svg>
      </Circle>
      {open && (
        <PeoplePicker title={tr("¿La vemos juntos?")} multi confirmLabel={tr("Proponer")} onClose={() => setOpen(false)}
          emptyFriends={tr("Aún no sigues a nadie. Busca a tus amigos por su nombre o invítales desde Amigos.")}
          onDone={async ps => {
            const ok = await proposePlan(m, ps.map(p => p.id));
            setOpen(false);
            notify(ok
              ? { title: tr("¡Propuesta enviada!"), text: tr("{0} recibirá{1} un aviso para ver «{2}» contigo.", ps.length === 1 ? ps[0].name : tr("{0} amigos", ps.length), ps.length === 1 ? "" : "n", m.title) }
              : { title: tr("No se ha podido enviar"), text: tr("Falta un paso en la base de datos: amigos-y-planes.sql.") });
          }} />
      )}
    </>
  );
}
