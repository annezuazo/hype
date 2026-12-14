// El perfil de otra persona: lo que ha visto y sus opiniones (si es privado, solo si le sigues)
import { useEffect, useState } from "react";
import { tr } from "../i18n";
import { keyOf, useHype, useKeep, wFrom } from "../store";
import type { WatchedItem } from "../types";
import { Header, Poster } from "../components/ui";
import { FollowButton } from "../components/People";
import { Avatar, Flames } from "./Social";

type Prof = { id: string; name: string; hue: number; avatar?: string | null; is_private?: boolean };

/** Rejilla de lo visto o lista de opiniones (la usan tu perfil y el de los demás) */
export function SeenOrReviews({ items, mode }: { items: WatchedItem[]; mode: "vistas" | "opiniones" }) {
  const { open } = useHype();
  if (mode === "vistas") {
    if (!items.length) return <p className="muted" style={{ fontSize: 14, margin: "18px 0" }}>{tr("Todavía no ha marcado nada como visto.")}</p>;
    return (
      <div className="grid" style={{ padding: 0 }}>
        {items.map(w => (
          <button key={keyOf(w)} className="tap" onClick={() => open({ id: w.id, type: w.type, title: w.title, year: w.year, poster: w.poster })} style={{ display: "block", alignSelf: "start", minWidth: 0, textAlign: "left", color: "var(--ink)" }}>
            <Poster m={w} />
            {!!w.rating && <span style={{ display: "block", marginTop: 6 }}><Flames n={w.rating} size={12} /></span>}
          </button>
        ))}
      </div>
    );
  }
  const rated = items.filter(w => w.rating);
  if (!rated.length) return <p className="muted" style={{ fontSize: 14, margin: "18px 0" }}>{tr("Todavía no hay opiniones.")}</p>;
  return (
    <div>
      {rated.map(w => (
        <button key={keyOf(w)} className="tap" onClick={() => open({ id: w.id, type: w.type, title: w.title, year: w.year, poster: w.poster })}
          style={{ display: "flex", gap: 12, width: "100%", padding: "12px 0", borderBottom: "1px solid var(--line)", textAlign: "left", color: "var(--ink)" }}>
          <span style={{ width: 54, flexShrink: 0 }}><Poster m={w} width={54} /></span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
              <b style={{ font: "800 14.5px var(--sans)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{w.title}</b>
              <Flames n={w.rating ?? 0} size={12} />
            </span>
            {w.body ? (
              <span style={{ display: "block", marginTop: 5, fontSize: 13.5, lineHeight: 1.45, color: "var(--mid)", ...(w.spoiler ? { filter: "blur(5px)" } : {}) }}>{w.body}</span>
            ) : <span className="muted" style={{ display: "block", marginTop: 5, fontSize: 12.5 }}>{tr("Sin comentario")}</span>}
            {!!w.reactions?.length && <span style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 7 }}>{w.reactions.map(r => <span key={r} className="chip" style={{ padding: "4px 9px", fontSize: 11.5 }}>{tr(r)}</span>)}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}

export function Usuario() {
  const { cloud, user, userView, following } = useHype();
  const [p, setP] = useState<Prof | null>(null);
  const [items, setItems] = useState<WatchedItem[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [mode, setMode] = useKeep<"vistas" | "opiniones">(`usuario:${userView}`, "vistas");
  const follows = !!userView && following.includes(userView);

  useEffect(() => {
    if (!cloud || !userView) return;
    let ok = true;
    (async () => {
      const [{ data: prof }, { data: rows }] = await Promise.all([
        cloud.from("public_profiles").select("*").eq("id", userView).maybeSingle(),
        cloud.from("watched").select("*").eq("user_id", userView).order("watched_at", { ascending: false }).limit(300),
      ]);
      if (!ok) return;
      if (!prof) setMissing(true);
      setP(prof as Prof | null);
      setItems((rows ?? []).map(wFrom));
    })().catch(() => ok && setItems([]));
    return () => { ok = false; };
  }, [cloud, userView, follows]);

  if (!cloud || !user) return <div className="screen"><Header back title="" /></div>;
  const locked = !!p?.is_private && !follows;
  const list = items ?? [];
  return (
    <div className="screen">
      <Header back title="" />
      <div className="scroll" style={{ padding: "0 20px 28px" }}>
        {missing ? <p className="muted" style={{ textAlign: "center", marginTop: 40 }}>{tr("No hemos encontrado a esta persona.")}</p> : !p ? <div className="skel" style={{ height: 220, borderRadius: 20 }} /> : (
          <>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 8 }}>
              <Avatar name={p.name} hue={p.hue} src={p.avatar} size={84} />
              <h1 style={{ margin: "6px 0 0", font: "800 22px var(--display)", letterSpacing: "-.04em" }}>{p.name}</h1>
              <div className="muted" style={{ fontSize: 13 }}>{p.is_private ? tr("Perfil privado") : tr("Perfil público")}</div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, margin: "18px 0 14px" }}>
              {([[locked ? "—" : list.length, tr("Vistos")], [locked ? "—" : list.filter(w => w.rating).length, tr("Opiniones")]] as const).map(([n, l]) => (
                <div key={l} style={{ padding: 12, borderRadius: 16, background: "var(--card)", border: "1px solid var(--line)" }}>
                  <div style={{ font: "900 22px var(--display)", letterSpacing: "-.04em" }}>{n}</div>
                  <div className="muted" style={{ font: "700 12px var(--sans)", marginTop: 2 }}>{l}</div>
                </div>
              ))}
            </div>
            <FollowButton id={p.id} isPrivate={!!p.is_private} big />
            {locked ? (
              <div style={{ display: "grid", justifyItems: "center", textAlign: "center", gap: 8, padding: "48px 10px" }}>
                <span aria-hidden style={{ width: 64, height: 64, borderRadius: "50%", border: "2px solid var(--line)", display: "grid", placeItems: "center" }}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="10" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
                </span>
                <b style={{ font: "800 18px var(--display)", letterSpacing: "-.03em", marginTop: 6 }}>{tr("Esta cuenta es privada")}</b>
                <span className="muted" style={{ fontSize: 13.5, lineHeight: 1.5 }}>{tr("Cuando {0} acepte tu solicitud, verás lo que ve y sus opiniones.", p.name)}</span>
              </div>
            ) : (
              <>
                <div role="tablist" style={{ display: "flex", gap: 22, borderBottom: "1px solid var(--line)", margin: "22px 0 14px" }}>
                  {([["vistas", tr("Vistas · {0}", list.length)], ["opiniones", tr("Opiniones · {0}", list.filter(w => w.rating).length)]] as const).map(([k, l]) => (
                    <button key={k} role="tab" aria-selected={mode === k} className="tap" onClick={() => setMode(k)}
                      style={{ padding: "4px 0 10px", marginBottom: -1, font: "800 14.5px var(--sans)", color: mode === k ? "var(--ink)" : "var(--low)", borderBottom: mode === k ? "2px solid var(--fire)" : "2px solid transparent" }}>{l}</button>
                  ))}
                </div>
                {items === null ? <div className="skel" style={{ height: 200, borderRadius: 16 }} /> : <SeenOrReviews items={list} mode={mode} />}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
