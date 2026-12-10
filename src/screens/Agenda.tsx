import { useEffect, useMemo, useState } from "react";
import { providerLink, upcoming } from "../api";
import { useHype } from "../store";
import type { InboxItem } from "../types";
import { Header, I, Poster, ProviderBadge } from "../components/ui";
import { Avatar } from "./Social";
import { addDays, dayLabel, myAgenda, today, type AgendaItem } from "../lib/agenda";

const TAGS: Record<AgendaItem["kind"], string> = { capitulo: "Nuevo capítulo", temporada: "Nueva temporada", serie: "Serie nueva", peli: "Peli" };

// ─── Calendario de estrenos ─────────────────────────────────────────────────

export function Calendario() {
  const { radar, progress, watched, open, myPlatforms, hasReminder, toggleReminder, notify } = useHype();
  const [tabSel, setTab] = useState<"mio" | "todo">("mio");
  const [mine, setMine] = useState<AgendaItem[] | null>(null);
  const [all, setAll] = useState<AgendaItem[] | null>(null);
  const [day, setDay] = useState<string | null>(null);

  useEffect(() => { myAgenda(radar, progress, watched).then(setMine).catch(() => setMine([])); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (tabSel !== "todo" || all) return;
    const t = today();
    upcoming(myPlatforms).then(list => setAll(list.filter(m => m.date >= t).map(m => ({
      date: m.date, media: { id: m.id, type: m.type, title: m.title, poster: m.poster },
      kind: m.type === "movie" ? "peli" : "serie", label: m.type === "movie" ? "Peli" : "Serie nueva",
    } as AgendaItem)).sort((a, b) => a.date.localeCompare(b.date)))).catch(() => setAll([]));
  }, [tabSel, all, myPlatforms]);

  const list = tabSel === "mio" ? mine : all;
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(today(), i)), []);
  const has = new Set((list ?? []).map(i => i.date));
  const shown = (list ?? []).filter(i => !day || i.date === day);
  const groups: { date: string; items: AgendaItem[] }[] = [];
  for (const i of shown) { const g = groups[groups.length - 1]; if (g && g.date === i.date) g.items.push(i); else groups.push({ date: i.date, items: [i] }); }

  return (
    <div className="screen">
      <Header back title="Estrenos" />
      <div className="pad" style={{ display: "flex", gap: 6, flexShrink: 0 }}>
        {([["mio", "Lo tuyo"], ["todo", "Próximos estrenos"]] as const).map(([k, l]) => (
          <button key={k} className={`tap chip${tabSel === k ? " on" : ""}`} aria-pressed={tabSel === k} onClick={() => { setTab(k); setDay(null); }}>{l}</button>
        ))}
      </div>
      <div className="hrow" role="group" aria-label="Elegir día" style={{ gap: 6, padding: "14px 20px 10px", flexShrink: 0 }}>
        {days.map(d => {
          const dt = new Date(d + "T12:00:00"), on = day === d;
          return (
            <button key={d} className="tap" aria-pressed={on} onClick={() => setDay(on ? null : d)}
              style={{ width: 46, flexShrink: 0, padding: "8px 0 7px", borderRadius: 14, display: "grid", justifyItems: "center", gap: 2, background: on ? "var(--flame-deep)" : "var(--card)", border: `1px solid ${on ? "transparent" : "var(--line)"}`, color: on ? "#fff" : "var(--ink)" }}>
              <span style={{ font: "700 10.5px var(--sans)", textTransform: "uppercase", opacity: 0.75 }}>{dt.toLocaleDateString("es-ES", { weekday: "short" }).replace(".", "")}</span>
              <span style={{ font: "800 17px var(--display)" }}>{dt.getDate()}</span>
              <span style={{ width: 5, height: 5, borderRadius: 3, background: has.has(d) ? (on ? "#fff" : "var(--fire)") : "transparent" }} />
            </button>
          );
        })}
      </div>
      <div className="scroll" style={{ padding: "4px 20px 24px" }}>
        {list === null ? (
          <div style={{ display: "grid", gap: 10 }}>{[0, 1, 2, 3].map(i => <div key={i} className="skel" style={{ height: 76 }} />)}</div>
        ) : !groups.length ? (
          <div className="muted" style={{ textAlign: "center", padding: "40px 16px", fontSize: 14, lineHeight: 1.5 }}>
            {day ? `Nada para el ${dayLabel(day).toLowerCase()}.` : tabSel === "mio" ? "Cuando tengas series en el radar o vayas siguiendo una, aquí verás cuándo salen los capítulos y los estrenos." : "No hemos encontrado estrenos próximos."}
          </div>
        ) : groups.map(g => (
          <section key={g.date} style={{ marginBottom: 14 }}>
            <h2 className="label" style={{ margin: "6px 0 8px", color: g.date === today() ? "var(--fire-2)" : undefined }}>{dayLabel(g.date)}</h2>
            {g.items.map(i => {
              const on = hasReminder(i.media, i.date);
              return (
                <div key={`${i.media.type}-${i.media.id}-${i.label}`} style={{ display: "flex", alignItems: "center", gap: 10, borderTop: "1px solid var(--line)" }}>
                  <button className="tap" onClick={() => open({ ...i.media })} style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 12, padding: "8px 0", color: "var(--ink)", textAlign: "left" }}>
                    <span style={{ width: 44, flexShrink: 0 }}><Poster m={i.media} width={44} /></span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: "block", font: "800 14.5px var(--sans)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i.media.title}</span>
                      <span className="muted" style={{ display: "block", fontSize: 12.5, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i.label}{i.name && i.kind === "capitulo" ? ` · «${i.name}»` : ""}</span>
                    </span>
                    <span style={{ padding: "4px 8px", borderRadius: 7, font: "800 10.5px var(--sans)", whiteSpace: "nowrap", background: i.out ? "var(--flash)" : "var(--raised)", color: i.out ? "var(--on-flash)" : "var(--mid)" }}>{i.out ? "Ya está" : TAGS[i.kind]}</span>
                  </button>
                  {!i.out && (
                    <button className="tap" aria-pressed={on} aria-label={on ? `Quitar el recordatorio de ${i.media.title}` : `Recuérdame ${i.media.title}`} title={on ? "Te lo recordaremos" : "Recuérdamelo"}
                      onClick={async () => { const now = await toggleReminder({ ...i.media, date: i.date, label: i.label }); notify(now ? { title: "Te lo recordamos", text: `${dayLabel(i.date)} te llega un aviso.` } : { title: "Recordatorio quitado" }); }}
                      style={{ width: 36, height: 36, flexShrink: 0, borderRadius: "50%", display: "grid", placeItems: "center", background: on ? "var(--flash)" : "transparent", color: on ? "var(--on-flash)" : "var(--low)", border: on ? 0 : "1px solid var(--line)" }}>
                      <span style={{ width: 16, height: 16, display: "grid" }}>{I.bell}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </section>
        ))}
      </div>
    </div>
  );
}

// ─── Buzón de avisos ────────────────────────────────────────────────────────

const ago = (t: number) => {
  const s = (Date.now() - t) / 1000;
  if (s < 3600) return `Hace ${Math.max(1, Math.round(s / 60))} min`;
  if (s < 86400) return `Hace ${Math.round(s / 3600)} h`;
  const d = Math.round(s / 86400);
  return d === 1 ? "Ayer" : `Hace ${d} días`;
};

export function Avisos() {
  const { inbox, markInboxRead, open, go, refreshPlans, refreshNights, answerPlan, setListId, setNightId, notify } = useHype();
  const [seen] = useState(() => new Set(inbox.filter(x => x.read).map(x => x.id)));
  const [busy, setBusy] = useState<number | null>(null);
  useEffect(() => { refreshPlans(); refreshNights(); }, [refreshPlans, refreshNights]);
  useEffect(() => () => markInboxRead(), [markInboxRead]);
  const toList = (id?: string | null) => { if (id) { setListId(id); go("lista"); } };
  const reply = async (n: InboxItem, yes: boolean) => {
    if (!n.planId || busy) return;
    setBusy(n.planId);
    const r = await answerPlan(n.planId, yes);
    setBusy(null);
    if (!r) { notify({ title: "No se ha podido contestar", text: "Revisa la conexión." }); return; }
    notify(yes ? { title: "¡Te apuntas!", text: `Le avisamos a ${n.who?.name ?? "tu amigo"}. Ya está en vuestra lista.`, onTap: () => toList(r.listId) } : { title: "Le diremos que otro día" });
  };
  const unread = inbox.some(x => !x.read);

  const action = (n: InboxItem) => {
    if (n.kind === "plan") {
      if (!n.answer) return (
        <span style={{ display: "flex", gap: 8, marginTop: 9 }}>
          <button className="tap" disabled={busy === n.planId} onClick={() => reply(n, true)} style={{ ...btn(true), marginTop: 0 }}>¡Me apunto!</button>
          <button className="tap" disabled={busy === n.planId} onClick={() => reply(n, false)} style={{ ...btn(false), marginTop: 0 }}>Otro día</button>
        </span>
      );
      return n.answer === "si"
        ? <button className="tap" onClick={() => toList(n.listId)} style={btn(false)}>Te apuntaste · Ver la lista</button>
        : <span className="muted" style={{ display: "block", marginTop: 8, font: "700 12px var(--sans)" }}>Dijiste «otro día»</span>;
    }
    if (n.kind === "noche" && n.nightId) return <button className="tap" onClick={() => { setNightId(n.nightId!); go("noche"); }} style={btn(true)}>Entrar a votar</button>;
    if (n.kind === "valorar" && n.media) return <button className="tap" onClick={() => open({ ...n.media! })} style={btn(true)}>Ponerle nota</button>;
    if (n.kind === "respuesta") return n.listId ? <button className="tap" onClick={() => toList(n.listId)} style={btn(false)}>Ver la lista</button> : null;
    if (n.kind === "llega" && n.provider && n.media) {
      const href = providerLink(n.provider, n.media.title);
      if (href) return <a href={href} target="_blank" rel="noopener noreferrer" style={btn(true)}>Ver en {n.provider.name} ↗</a>;
    }
    if (n.kind === "capitulo" && n.media) return <button className="tap" onClick={() => open({ ...n.media! })} style={btn(false)}>Seguir viéndola</button>;
    if (n.kind === "seguidor") return <button className="tap" onClick={() => go("amigos")} style={btn(false)}>Ver amigos</button>;
    if (n.kind === "lista") return <button className="tap" onClick={() => go("listas")} style={btn(false)}>Ver la lista</button>;
    return null;
  };

  return (
    <div className="screen">
      <Header back title="Avisos" right={unread ? <button className="tap" onClick={markInboxRead} style={{ minHeight: 40, font: "800 12.5px var(--sans)", color: "var(--fire-2)" }}>Marcar todo leído</button> : undefined} />
      <div className="scroll" style={{ padding: "0 20px 24px" }}>
        {!inbox.length ? (
          <div style={{ display: "grid", placeItems: "center", textAlign: "center", padding: "60px 20px" }}>
            <span style={{ width: 64, height: 64, borderRadius: "50%", display: "grid", placeItems: "center", background: "rgba(255,90,31,.14)", color: "var(--fire-2)" }}><span style={{ width: 28, height: 28, display: "grid" }}>{I.bell}</span></span>
            <div className="h2" style={{ fontSize: 18, marginTop: 16 }}>Sin avisos todavía</div>
            <p className="muted" style={{ fontSize: 14, lineHeight: 1.5, margin: "8px 0 0" }}>Aquí verás cuando algo de tu radar llegue a tus plataformas, los capítulos nuevos de lo que sigues y los estrenos de mañana.</p>
          </div>
        ) : inbox.map(n => {
          const fresh = !seen.has(n.id) && !n.read;
          return (
            <div key={n.id} style={{ display: "flex", gap: 12, padding: "14px 0", borderTop: "1px solid var(--line)" }}>
              <span style={{ width: 46, flexShrink: 0, position: "relative" }}>
                {n.who ? <Avatar name={n.who.name} hue={n.who.hue} src={n.who.avatar} size={46} /> : n.media ? <Poster m={n.media} width={46} /> : (
                  <span style={{ width: 46, height: 46, borderRadius: "50%", display: "grid", placeItems: "center", background: "var(--raised)", color: "var(--fire-2)" }}><span style={{ width: 22, height: 22, display: "grid" }}>{n.kind === "seguidor" ? I.user : I.bell}</span></span>
                )}
                {n.provider && <span style={{ position: "absolute", right: -6, bottom: -6 }}><ProviderBadge p={n.provider} size={22} /></span>}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  {fresh && <span aria-label="Nuevo" style={{ width: 8, height: 8, borderRadius: 4, background: "var(--fire)", flexShrink: 0 }} />}
                  <b style={{ font: "800 14.5px var(--sans)" }}>{n.title}</b>
                </div>
                <div style={{ fontSize: 13.5, lineHeight: 1.4, color: "var(--mid)", marginTop: 3 }}>{n.text}</div>
                <div className="muted" style={{ font: "600 11.5px var(--sans)", marginTop: 5 }}>{ago(n.at)}</div>
                {action(n)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const btn = (primary: boolean) => ({
  display: "inline-flex", alignItems: "center", marginTop: 9, minHeight: 34, padding: "0 13px", borderRadius: 999, textDecoration: "none",
  background: primary ? "var(--flame-deep)" : "var(--raised)", color: "#fff", font: "800 12px var(--sans)",
}) as const;
