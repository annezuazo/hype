import { tr } from "./i18n";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Detail, InboxItem, Media, MediaType, Provider, RadarItem, Reminder, Screen, WatchedItem } from "./types";
import type { User } from "@supabase/supabase-js";
import { isDemo, onDemoChange, whereToWatch } from "./api";
import { authError, cloud as cloudClient } from "./lib/supabase";

function usePersistent<T>(key: string, initial: T, ns = "hype") {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(ns + ":" + key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try { localStorage.setItem(ns + ":" + key, JSON.stringify(value)); } catch { /* sin almacenamiento */ }
  }, [key, value, ns]);
  return [value, setValue] as const;
}

export type Notice = { title?: string; text?: string; onTap?: () => void; ms?: number; id?: number; poster?: string | null; provider?: Provider };
export const keyOf = (m: { id: number; type: MediaType }) => `${m.type}-${m.id}`;
export type AuthResult = { ok: boolean; message?: string; needsConfirm?: boolean };

const toRow = (r: RadarItem, userId: string) => ({
  user_id: userId, tmdb_id: r.id, media_type: r.type, title: r.title, year: r.year ?? null, poster: r.poster ?? null,
  seen: r.seen, added_at: new Date(r.addedAt).toISOString(), checked_at: r.checkedAt ? new Date(r.checkedAt).toISOString() : null,
});
const wRow = (w: WatchedItem, userId: string) => ({
  user_id: userId, tmdb_id: w.id, media_type: w.type, title: w.title, year: w.year ?? null, poster: w.poster ?? null,
  minutes: w.minutes, genres: w.genres, rating: w.rating ?? null, reactions: w.reactions, body: w.body ?? null, spoiler: w.spoiler,
  watched_at: new Date(w.at).toISOString(), updated_at: new Date().toISOString(),
});
export const wFrom = (x: any): WatchedItem => ({
  id: x.tmdb_id, type: x.media_type, title: x.title, year: x.year ?? undefined, poster: x.poster, minutes: x.minutes ?? 0,
  genres: x.genres ?? [], rating: x.rating ?? undefined, reactions: x.reactions ?? [], body: x.body ?? undefined, spoiler: !!x.spoiler,
  at: Date.parse(x.watched_at),
});
/** Minutos que te ha llevado ver algo (pelis: duración; series: capítulos × duración) */
export const minutesOf = (d: Detail) => (d.type === "movie" ? d.runtime ?? 110 : (d.runtime || 45) * (d.episodes || (d.seasons || 1) * 8));

const fromRow = (x: any): RadarItem => ({
  id: x.tmdb_id, type: x.media_type, title: x.title, year: x.year ?? undefined, poster: x.poster, seen: x.seen ?? [],
  addedAt: Date.parse(x.added_at), checkedAt: x.checked_at ? Date.parse(x.checked_at) : undefined,
});

/** `showcase`: el móvil de la web de presentación (solo inicio y fichas, con datos aparte) */
function useHypeState(showcase: boolean) {
  const ns = showcase ? "hype-web" : "hype";
  const [onboarded, setOnboarded] = usePersistent("onboarded", false, ns);
  const [myPlatforms, setMyPlatforms] = usePersistent<number[]>("platforms", [], ns);
  const [platformNames, setPlatformNames] = usePersistent<Record<number, string>>("platform-names", {}, ns);
  const [radar, setRadar] = usePersistent<RadarItem[]>("radar", [], ns);
  const [watched, setWatched] = usePersistent<Record<string, WatchedItem>>("watched", {}, ns);
  const [publicName, setPublicNameState] = useState<string | null>(null);
  /** Perfil privado: para seguirte te tienen que mandar una solicitud */
  const [isPrivate, setIsPrivateState] = useState(false);
  /** Solicitudes que te han mandado (perfil privado) y las que has mandado tú */
  const [requests, setRequests] = useState<{ id: string; name: string; hue: number; avatar?: string | null; at: number }[]>([]);
  const [sentRequests, setSentRequests] = usePersistent<string[]>("sent-requests", [], "hype");
  /** El perfil de otra persona que estás mirando */
  const [userView, setUserView] = useState<string | null>(null);
  const [avatar, setAvatarState] = usePersistent<string | null>("avatar", null, ns);
  /** Buzón de avisos dentro de la app */
  const [inbox, setInbox] = usePersistent<InboxItem[]>("inbox", [], ns);
  const addInbox = useCallback((items: InboxItem[]) => {
    if (!items.length) return;
    setInbox(p => {
      const byId = new Map(items.map(x => [x.id, x]));
      let changed = false;
      const kept = p.map(x => {
        const n = byId.get(x.id);
        if (n && n.answer && n.answer !== x.answer) { changed = true; return { ...x, answer: n.answer, listId: n.listId ?? x.listId }; }
        return x;
      });
      const have = new Set(p.map(x => x.id));
      const fresh = items.filter(x => !have.has(x.id));
      return fresh.length || changed ? [...fresh, ...kept].sort((a, b) => b.at - a.at).slice(0, 80) : p;
    });
  }, [setInbox]);
  const markInboxRead = useCallback(() => setInbox(p => p.map(x => (x.read ? x : { ...x, read: true }))), [setInbox]);
  /** Apuntar como vista solo en este móvil (el servidor ya la ha guardado en tu cuenta) */
  const seenLocal = useCallback((it: { id: number; type: MediaType; title: string; year?: string; poster?: string | null; minutes?: number; genres?: number[] }) => {
    setWatched(p => (p[keyOf(it)] ? p : { ...p, [keyOf(it)]: { id: it.id, type: it.type, title: it.title, year: it.year, poster: it.poster, minutes: it.minutes ?? 0, genres: it.genres ?? [], reactions: [], spoiler: false, at: Date.now() } }));
  }, [setWatched]);

  /** Lo que pagas al mes por cada plataforma (lo pones tú) */
  const [prices, setPrices] = usePersistent<Record<number, number>>("prices", {}, ns);
  /** Buscar: solo lo que está en tus plataformas */
  const [onlyMine, setOnlyMine] = usePersistent("only-mine", false, ns);
  /** Lista abierta y enlace de invitación pendiente (?lista=…) */
  const [listId, setListId] = useState<string | null>(null);
  const pendingList = useRef<string | null>((() => { try { return new URL(location.href).searchParams.get("lista"); } catch { return null; } })());
  const pendingFriend = useRef<string | null>((() => { try { return new URL(location.href).searchParams.get("amigo"); } catch { return null; } })());
  const [knownFollowers, setKnownFollowers] = usePersistent<string[] | null>("followers", null, ns);
  /** Por dónde vas en cada serie: temporada y último capítulo visto */
  const [progress, setProgressState] = usePersistent<Record<number, { s: number; e: number }>>("progress", {}, ns);
  const [following, setFollowing] = useState<string[]>([]);

  // Cuentas (solo en la app, nunca en el móvil de la web)
  const cloud = showcase ? null : cloudClient;
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!cloud);
  const [synced, setSynced] = useState(false);
  const bootWithSession = useRef(false);
  const pendingRadar = useRef<false | true | "radar" | "avisos" | "noche">(false);
  const [nightId, setNightId] = useState<string | null>(null);
  const [personId, setPersonId] = useState<number | null>(null);
  /** «Recuérdamelo»: te avisamos el día que sale */
  const [reminders, setReminders] = usePersistent<Record<string, Reminder>>("reminders", {}, showcase ? "hype-web" : "hype");

  // Navegación
  const [screen, setScreen] = useState<Screen>(showcase || (!cloud && onboarded) ? "inicio" : "bienvenida");
  const screenRef = useRef(screen);
  screenRef.current = screen;
  // Cada paso guarda la pantalla, lo que tenía abierto y hasta dónde habías bajado
  const [, setStack] = useState<NavEntry[]>([]);
  const [current, setCurrent] = useState<Media | null>(null);
  const ctx = useRef<{ media: Media | null; listId: string | null; personId: number | null; nightId: string | null; userView: string | null }>({ media: null, listId: null, personId: null, nightId: null, userView: null });

  const go = useCallback((s: Screen) => {
    const from = screenRef.current;
    screenRef.current = s;
    const entry: NavEntry = { s: from, ...ctx.current, scroll: readScroll() };
    setStack(p => [...p, entry].slice(-30));
    setScreen(s);
  }, []);
  const tab = useCallback((s: Screen) => { setStack([]); screenRef.current = s; setScreen(s); }, []);
  const back = useCallback(() => {
    setStack(p => {
      const n = [...p];
      const e = n.pop();
      if (!e) { setScreen("inicio"); screenRef.current = "inicio"; return n; }
      setCurrent(e.media); setListId(e.listId); setPersonId(e.personId); setNightId(e.nightId); setUserView(e.userView);
      pendingScroll.v = e.scroll;
      screenRef.current = e.s;
      setScreen(e.s);
      return n;
    });
  }, []);
  ctx.current = { media: current, listId, personId, nightId, userView };
  const open = useCallback((m: Media) => { setCurrent(m); go("detalle"); }, [go]);

  // Avisos tipo banner
  const [notice, setNotice] = useState<Notice | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notify = useCallback((n: Notice) => {
    setNotice({ ...n, id: Date.now() });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(null), n.ms ?? 4200);
  }, []);
  const hideNotice = useCallback(() => {
    setNotice(null);
    if (timer.current) clearTimeout(timer.current);
  }, []);

  // Modo demo (sin clave de TMDB todavía)
  const [demo, setDemo] = useState(isDemo());
  useEffect(() => onDemoChange(setDemo), []);

  // Plataformas de cada título del radar (lo último que sabemos)
  const [avail, setAvail] = useState<Record<string, Provider[]>>({});

  const inRadar = useCallback((m: { id: number; type: MediaType }) => radar.some(r => r.id === m.id && r.type === m.type), [radar]);

  const userId = user?.id;
  const addToRadar = useCallback((m: Media, stream: Provider[] = []) => {
    const item: RadarItem = { id: m.id, type: m.type, title: m.title, year: m.year, poster: m.poster, addedAt: Date.now(), seen: stream.map(s => s.id), checkedAt: Date.now() };
    setRadar(p => (p.some(r => r.id === m.id && r.type === m.type) ? p : [item, ...p]));
    if (cloud && userId) cloud.from("radar").upsert(toRow(item, userId), { onConflict: "user_id,media_type,tmdb_id" }).then();
    if (stream.length) setAvail(a => ({ ...a, [keyOf(m)]: stream }));
    notify({ title: tr("Añadida a tu radar"), text: stream.length ? tr("«{0}» ya se puede ver. La tienes guardada.", m.title) : tr("Te avisamos en cuanto «{0}» llegue a una plataforma.", m.title) });
  }, [setRadar, notify, cloud, userId]);

  const removeFromRadar = useCallback((m: { id: number; type: MediaType }) => {
    setRadar(p => p.filter(r => !(r.id === m.id && r.type === m.type)));
    if (cloud && userId) cloud.from("radar").delete().eq("user_id", userId).eq("media_type", m.type).eq("tmdb_id", m.id).then();
  }, [setRadar, cloud, userId]);

  /**
   * Comprueba el radar: si un título ha llegado a una plataforma nueva desde la última vez, avisa.
   * (Mientras la app esté cerrada no puede avisar: eso necesita un servidor; ver README.)
   */
  const checked = useRef(false);
  const checkRadar = useCallback(async () => {
    if (checked.current || radar.length === 0) return;
    checked.current = true;
    const arrivals: { item: RadarItem; prov: Provider }[] = [];
    const next = await Promise.all(radar.slice(0, 30).map(async item => {
      try {
        const w = await whereToWatch(item.type, item.id);
        setAvail(a => ({ ...a, [keyOf(item)]: w.stream }));
        const fresh = w.stream.filter(p => !item.seen.includes(p.id));
        const mine = fresh.find(p => myPlatforms.includes(p.id)) ?? fresh[0];
        if (mine) arrivals.push({ item, prov: mine });
        return { ...item, seen: w.stream.map(p => p.id), checkedAt: Date.now() };
      } catch {
        return item;
      }
    }));
    setRadar(p => p.map(r => next.find(n => n.id === r.id && n.type === r.type) ?? r));
    if (cloud && userId) {
      const db = cloud;
      for (const n of next) db.from("radar").update({ seen: n.seen, checked_at: new Date().toISOString() }).eq("user_id", userId).eq("media_type", n.type).eq("tmdb_id", n.id).then();
    }
    addInbox(arrivals.map(a => ({
      id: `llega-${keyOf(a.item)}-${a.prov.id}`, kind: "llega" as const, at: Date.now(),
      title: tr("¡Ya está! {0}", a.item.title), text: tr("Acaba de llegar a {0}.", a.prov.name),
      poster: a.item.poster, provider: a.prov, media: { id: a.item.id, type: a.item.type, title: a.item.title, poster: a.item.poster },
    })));
    if (arrivals.length) {
      const first = arrivals[0];
      notify({
        title: tr("¡HYPE! Ya está"),
        text: arrivals.length === 1
          ? tr("«{0}» acaba de llegar a {1}.", first.item.title, first.prov.name)
          : tr("«{0}» y {1} más acaban de llegar a tus plataformas.", first.item.title, arrivals.length - 1),
        onTap: () => tab("radar"),
        ms: 7000,
      });
    }
  }, [radar, myPlatforms, setRadar, notify, tab, cloud, userId, addInbox]);

  // ─── «¿La vemos juntos?» ─────────────────────────────────────────────────
  const planPush = useCallback(async (plan: number) => {
    if (!cloud) return;
    const token = (await cloud.auth.getSession()).data.session?.access_token;
    fetch("/api/plan-push", { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ plan }) }).catch(() => {});
  }, [cloud]);

  const refreshPlans = useCallback(async () => {
    if (!cloud || !userId) return;
    const since = new Date(Date.now() - 45 * 864e5).toISOString();
    const { data, error } = await cloud.from("plans").select("*").or(`to_user.eq.${userId},from_user.eq.${userId}`).gte("created_at", since).order("created_at", { ascending: false }).limit(60);
    if (error || !data?.length) return;
    const ids = [...new Set(data.map((x: any) => (x.from_user === userId ? x.to_user : x.from_user)))];
    const { data: ps } = await cloud.from("public_profiles").select("*").in("id", ids);
    const P = new Map((ps ?? []).map((p: any) => [p.id, p]));
    const items: InboxItem[] = [];
    for (const x of data as any[]) {
      const media = { id: x.tmdb_id, type: x.media_type as MediaType, title: x.title, poster: x.poster };
      if (x.to_user === userId) {
        const p = P.get(x.from_user);
        const who = { id: x.from_user, name: p?.name ?? tr("Alguien"), hue: p?.hue ?? 20, avatar: p?.avatar ?? null };
        items.push({ id: `plan-${x.id}`, kind: "plan", at: Date.parse(x.created_at), title: tr("{0} quiere ver «{1}» contigo", who.name, x.title), text: tr("¿Te apuntas?"), media, poster: x.poster, planId: x.id, who, answer: x.status === "pendiente" ? undefined : x.status, listId: x.list_id });
      } else if (x.status !== "pendiente") {
        const p = P.get(x.to_user);
        const who = { id: x.to_user, name: p?.name ?? tr("Alguien"), hue: p?.hue ?? 20, avatar: p?.avatar ?? null };
        items.push(x.status === "si"
          ? { id: `resp-${x.id}`, kind: "respuesta", at: Date.parse(x.answered_at ?? x.created_at), title: tr("¡{0} se apunta!", who.name), text: tr("«{0}» ya está en vuestra lista.", x.title), media, poster: x.poster, who, listId: x.list_id }
          : { id: `resp-${x.id}`, kind: "respuesta", at: Date.parse(x.answered_at ?? x.created_at), title: tr("{0} no puede esta vez", who.name), text: tr("«{0}». Proponedlo otro día.", x.title), media, poster: x.poster, who });
      }
    }
    addInbox(items);
  }, [cloud, userId, addInbox]);

  const remKey = (r: { type: MediaType; id: number; date: string }) => `${r.type}-${r.id}-${r.date}`;
  const hasReminder = useCallback((m: { type: MediaType; id: number }, date?: string) => Object.values(reminders).some(r => r.type === m.type && r.id === m.id && (!date || r.date === date)), [reminders]);
  const toggleReminder = useCallback(async (r: Reminder) => {
    const k = remKey(r), on = !!reminders[k];
    setReminders(p => { const n = { ...p }; if (on) delete n[k]; else n[k] = r; return n; });
    if (cloud && userId) {
      if (on) await cloud.from("reminders").delete().eq("user_id", userId).eq("media_type", r.type).eq("tmdb_id", r.id).eq("date", r.date);
      else await cloud.from("reminders").upsert({ user_id: userId, tmdb_id: r.id, media_type: r.type, title: r.title, poster: r.poster ?? null, date: r.date, label: r.label });
    }
    return !on;
  }, [reminders, setReminders, cloud, userId]);
  useEffect(() => {
    if (!cloud || !userId) return;
    cloud.from("reminders").select("*").gte("date", new Date().toISOString().slice(0, 10)).then(({ data, error }) => {
      if (error || !data) return;
      if (data.length) setReminders(Object.fromEntries(data.map((x: any) => { const r: Reminder = { id: x.tmdb_id, type: x.media_type, title: x.title, poster: x.poster, date: x.date, label: x.label ?? "" }; return [remKey(r), r]; })));
      else if (Object.keys(reminders).length) cloud.from("reminders").upsert(Object.values(reminders).map(r => ({ user_id: userId, tmdb_id: r.id, media_type: r.type, title: r.title, poster: r.poster ?? null, date: r.date, label: r.label }))).then();
    });
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps

  // El día del estreno, al buzón
  useEffect(() => {
    if (showcase) return;
    const t = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    addInbox(Object.values(reminders).filter(r => r.date === t).map(r => ({
      id: `recuerdo-${r.type}-${r.id}-${r.date}`, kind: "estreno" as const, at: Date.now(), title: tr("¡Hoy sale «{0}»!", r.title), text: tr("{0}. Te lo recordamos como pediste.", r.label),
      poster: r.poster, media: { id: r.id, type: r.type, title: r.title, poster: r.poster },
    })));
  }, [reminders]); // eslint-disable-line react-hooks/exhaustive-deps

  const refreshNights = useCallback(async () => {
    if (!cloud || !userId) return;
    const since = new Date(Date.now() - 3 * 864e5).toISOString();
    const { data, error } = await cloud.from("nights").select("id,owner,members,status,chosen,chosen_at,created_at").gte("created_at", since).order("created_at", { ascending: false }).limit(20);
    if (error || !data?.length) return;
    const owners = [...new Set(data.map((n: any) => n.owner))];
    const { data: ps } = await cloud.from("public_profiles").select("*").in("id", owners);
    const P = new Map((ps ?? []).map((p: any) => [p.id, p]));
    const items: InboxItem[] = [];
    for (const n of data as any[]) {
      const p = P.get(n.owner);
      const who = { id: n.owner, name: n.owner === userId ? tr("Tú") : p?.name ?? tr("Alguien"), hue: p?.hue ?? 20, avatar: p?.avatar ?? null };
      if (n.owner !== userId && Date.now() - Date.parse(n.created_at) < 14 * 3600e3)
        items.push({ id: `noche-${n.id}`, kind: "noche", at: Date.parse(n.created_at), title: tr("{0} te invita a elegir qué ver", who.name), text: tr("Esta noche, en grupo ({0} personas). Desliza y mira en cuál coincidís.", n.members.length), nightId: n.id, who });
      if (n.status === "elegida" && n.chosen) {
        const c = n.chosen;
        seenLocal({ id: c.id, type: c.type, title: c.title, year: c.year, poster: c.poster, minutes: c.minutes, genres: c.genres });
        const at = Date.parse(n.chosen_at ?? n.created_at);
        if (Date.now() - at > 8 * 3600e3)
          items.push({ id: `valorar-${n.id}`, kind: "valorar", at: at + 8 * 3600e3, title: tr("¿Qué os pareció «{0}»?", c.title), text: tr("La visteis en grupo ({0} personas). Ponle tu nota.", n.members.length), media: { id: c.id, type: c.type, title: c.title, poster: c.poster }, poster: c.poster });
      }
    }
    addInbox(items);
  }, [cloud, userId, addInbox, seenLocal]);

  const proposePlan = useCallback(async (m: { id: number; type: MediaType; title: string; poster?: string | null }, to: string[]) => {
    if (!cloud || !userId || !to.length) return false;
    const { data, error } = await cloud.from("plans").insert(to.map(t => ({ to_user: t, tmdb_id: m.id, media_type: m.type, title: m.title, poster: m.poster ?? null }))).select("id");
    if (error) return false;
    for (const r of data ?? []) planPush((r as any).id);
    return true;
  }, [cloud, userId, planPush]);

  const answerPlan = useCallback(async (planId: number, yes: boolean) => {
    if (!cloud) return false;
    const { data: lid, error } = await cloud.rpc("answer_plan", { p: planId, yes });
    if (error) return false;
    setInbox(p => p.map(x => (x.planId === planId ? { ...x, answer: yes ? "si" : "no", listId: (lid as string | null) ?? x.listId, read: true } : x)));
    if (yes) planPush(planId);
    return { listId: (lid as string | null) ?? null };
  }, [cloud, planPush, setInbox]);

  useEffect(() => {
    if (!userId) return;
    refreshPlans(); refreshNights();
    const onVis = () => { if (document.visibilityState === "visible") { refreshPlans(); refreshNights(); } };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [userId, refreshPlans, refreshNights]);

  /** Entrar en la lista del enlace de invitación (?lista=…) */
  const joinPending = useRef<() => void>(() => {});
  joinPending.current = async () => {
    const friend = pendingFriend.current;
    if (cloud && userId && friend && /^[0-9a-f-]{36}$/i.test(friend)) {
      pendingFriend.current = null;
      try { history.replaceState(null, "", location.pathname); } catch { /* nada */ }
      if (friend !== userId) {
        const { data: who, error: fe } = await cloud.rpc("accept_invite", { inviter: friend });
        if (!fe && who) {
          setFollowing(f => (f.includes(friend) ? f : [...f, friend]));
          socialPush(friend, "follow");
          notify({ title: tr("Ahora tú y {0} os seguís", who), text: tr("Ya podéis ver lo que veis y proponeros planes."), onTap: () => go("amigos"), ms: 6000 });
        }
      }
    }
    const id = pendingList.current;
    if (!cloud || !userId || !id || !/^[0-9a-f-]{36}$/i.test(id)) return;
    pendingList.current = null;
    try { history.replaceState(null, "", location.pathname); } catch { /* nada */ }
    const { data: name, error: je } = await cloud.rpc("join_list", { l: id });
    if (!je && name) {
      setListId(id); setStack([HOME_ENTRY]); setScreen("lista");
      notify({ title: tr("Te has unido a la lista"), text: tr("«{0}». Ya podéis añadir cosas entre todos.", name) });
    } else notify({ title: tr("No hemos encontrado esa lista"), text: tr("Puede que la hayan borrado.") });
  };

  // ─── Sesión ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!cloud) return;
    cloud.auth.getSession().then(({ data }) => {
      const u = data.session?.user ?? null;
      // Con sesión guardada, directos al inicio (sin ver la bienvenida ni un instante)
      if (u) { bootWithSession.current = true; setScreen("inicio"); }
      setUser(u);
      setAuthReady(true);
    });
    const { data } = cloud.auth.onAuthStateChange((_e, session) => setUser(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, [cloud]);

  // Tocar un aviso → abre el radar
  useEffect(() => {
    if (showcase) return;
    const target = (u: string) => new URL(u, location.origin).searchParams.get("ir");
    const t0 = target(location.href);
    const id0 = new URL(location.href).searchParams.get("id");
    if (t0 === "noche" && id0) { setNightId(id0); history.replaceState(null, "", "/"); pendingRadar.current = "noche"; }
    if (t0 === "radar" || t0 === "avisos") { history.replaceState(null, "", "/"); pendingRadar.current = t0; }
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type !== "hype-open") return;
      const t = target(e.data.url);
      if (t === "radar") tab("radar");
      if (t === "avisos") { setStack([HOME_ENTRY]); setScreen("avisos"); }
      const nid = new URL(e.data.url, location.origin).searchParams.get("id");
      if (t === "noche" && nid) { setNightId(nid); setStack([HOME_ENTRY]); setScreen("noche"); }
    };
    navigator.serviceWorker?.addEventListener("message", onMsg);
    return () => navigator.serviceWorker?.removeEventListener("message", onMsg);
  }, [showcase, tab]);

  // Al entrar: descarga tus datos (o sube los del móvil si la cuenta es nueva)
  useEffect(() => {
    if (!cloud || !userId) { setSynced(false); return; }
    const db = cloud;
    let cancelled = false;
    (async () => {
      const [{ data: profile, error: e1 }, { data: rows, error: e2 }, { data: seen }, { data: pub }, { data: fol }] = await Promise.all([
        db.from("profiles").select("platforms, platform_names").eq("id", userId).maybeSingle(),
        db.from("radar").select("*").order("added_at", { ascending: false }),
        db.from("watched").select("*").eq("user_id", userId),
        db.from("public_profiles").select("*").eq("id", userId).maybeSingle(),
        db.from("follows").select("followee").eq("follower", userId),
      ]);
      db.from("progress").select("*").then(({ data: pr, error: pe }) => {
        if (pe || !pr) return;
        if (pr.length) setProgressState(Object.fromEntries(pr.map((x: any) => [x.tmdb_id, { s: x.season, e: x.episode }])));
        else if (Object.keys(progress).length) db.from("progress").upsert(Object.entries(progress).map(([id, v]) => ({ user_id: userId, tmdb_id: Number(id), season: v.s, episode: v.e }))).then();
      });
      if (seen) {
        if (seen.length) setWatched(Object.fromEntries(seen.map(x => { const w = wFrom(x); return [keyOf(w), w]; })));
        else if (Object.keys(watched).length) db.from("watched").upsert(Object.values(watched).map(w => wRow(w, userId)), { onConflict: "user_id,media_type,tmdb_id" }).then();
      }
      setPublicNameState(pub?.name ?? null);
      // El nombre que pusiste al crear la cuenta: lo guardamos para que tus amigos te encuentren
      const metaName = (user?.user_metadata?.name as string | undefined)?.trim();
      if (!pub && metaName && metaName.length >= 2) {
        const hue = [...metaName].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
        db.from("public_profiles").upsert({ id: userId, name: metaName.slice(0, 30), hue }).then(({ error: pe }) => { if (!pe) setPublicNameState(metaName.slice(0, 30)); });
      }
      if (pub && "avatar" in pub) setAvatarState(pub.avatar ?? null);
      const fl = (fol ?? []).map((f: any) => f.followee as string);
      setFollowing(fl);
      setIsPrivateState(!!pub?.is_private);
      // Solicitudes: las que te llegan y las tuyas que ya han aceptado
      db.from("follow_requests").select("from_user, to_user, created_at").or(`to_user.eq.${userId},from_user.eq.${userId}`).then(async ({ data: rq, error: re }) => {
        if (re || !rq) return;
        const mine = rq.filter((r: any) => r.to_user === userId);
        const { data: ps } = mine.length ? await db.from("public_profiles").select("*").in("id", mine.map((r: any) => r.from_user)) : { data: [] as any[] };
        setRequests(mine.map((r: any) => { const p = (ps ?? []).find((x: any) => x.id === r.from_user); return { id: r.from_user, name: p?.name ?? tr("Alguien de HYPE"), hue: p?.hue ?? 20, avatar: p?.avatar ?? null, at: Date.parse(r.created_at) || Date.now() }; }));
        const stillPending = rq.filter((r: any) => r.from_user === userId).map((r: any) => r.to_user as string);
        setSentRequests(prev => {
          const accepted = prev.filter(id => fl.includes(id));
          if (accepted.length) db.from("public_profiles").select("id,name").in("id", accepted).then(({ data: ap }) => addInbox(accepted.map(id => ({
            id: `acepta-${id}`, kind: "seguidor" as const, at: Date.now(),
            title: tr("{0} ha aceptado tu solicitud", (ap ?? []).find((x: any) => x.id === id)?.name ?? tr("Alguien")), text: tr("Ya puedes ver lo que ve y sus opiniones."),
          }))));
          return stillPending;
        });
      });
      db.from("follows").select("follower, created_at").eq("followee", userId).then(async ({ data: fans }) => {
        if (!fans) return;
        const ids = fans.map((f: any) => f.follower as string);
        if (knownFollowers === null) { setKnownFollowers(ids); return; }
        const nuevos = fans.filter((f: any) => !knownFollowers.includes(f.follower));
        setKnownFollowers(ids);
        if (!nuevos.length) return;
        const { data: ps } = await db.from("public_profiles").select("id,name").in("id", nuevos.map((f: any) => f.follower));
        addInbox(nuevos.map((f: any) => ({
          id: `fan-${f.follower}`, kind: "seguidor" as const, at: Date.parse(f.created_at) || Date.now(),
          title: tr("{0} ahora te sigue", (ps ?? []).find((p: any) => p.id === f.follower)?.name ?? "Alguien"), text: tr("Mira qué le gusta y síguele tú también."),
        })));
      });
      if (cancelled) return;
      if (e1 || e2) {
        notify({ title: tr("Sin conexión"), text: tr("No hemos podido cargar tus datos. Revisa la conexión.") });
        if (screenRef.current === "bienvenida" || screenRef.current === "cuenta") tab("inicio");
        return;
      }
      const isNew = !profile;
      if (profile) {
        setMyPlatforms(profile.platforms ?? []);
        setPlatformNames(profile.platform_names ?? {});
        setOnboarded(true);
      } else {
        await db.from("profiles").upsert({ id: userId, platforms: myPlatforms, platform_names: platformNames });
      }
      if (rows && rows.length) setRadar(rows.map(fromRow));
      else if (radar.length) await db.from("radar").upsert(radar.map(r => toRow(r, userId)), { onConflict: "user_id,media_type,tmdb_id" });
      if (cancelled) return;
      setSynced(true);
      const s = screenRef.current;
      if (s === "bienvenida" || s === "cuenta" || (isNew && bootWithSession.current)) {
        setStack([]);
        setScreen(isNew ? "plataformas" : "inicio");
      }
      if (!isNew && pendingRadar.current) {
        const t = pendingRadar.current;
        pendingRadar.current = false;
        if (t === "avisos") { setStack([HOME_ENTRY]); setScreen("avisos"); }
        else if (t === "noche") { setStack([HOME_ENTRY]); setScreen("noche"); }
        else { setStack([]); setScreen("radar"); }
      }
      if (!isNew) joinPending.current();
      bootWithSession.current = false;
    })();
    return () => { cancelled = true; };
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Vistos y opiniones ──────────────────────────────────────────────────
  const pushWatched = useCallback((w: WatchedItem) => {
    if (cloud && userId) cloud.from("watched").upsert(wRow(w, userId), { onConflict: "user_id,media_type,tmdb_id" }).then();
  }, [cloud, userId]);

  const markWatched = useCallback((d: Detail) => {
    const w: WatchedItem = { id: d.id, type: d.type, title: d.title, year: d.year, poster: d.poster, minutes: minutesOf(d), genres: d.genreIds ?? [], reactions: [], spoiler: false, at: Date.now() };
    setWatched(p => ({ ...p, [keyOf(w)]: w }));
    pushWatched(w);
  }, [setWatched, pushWatched]);

  const unmarkWatched = useCallback((m: { id: number; type: MediaType }) => {
    setWatched(p => { const n = { ...p }; delete n[keyOf(m)]; return n; });
    if (cloud && userId) cloud.from("watched").delete().eq("user_id", userId).eq("media_type", m.type).eq("tmdb_id", m.id).then();
  }, [setWatched, cloud, userId]);

  const saveOpinion = useCallback(async (m: { id: number; type: MediaType }, o: { rating: number; reactions: string[]; body: string; spoiler: boolean }) => {
    const prev = watched[keyOf(m)];
    if (!prev) return false;
    const w: WatchedItem = { ...prev, rating: o.rating, reactions: o.reactions, body: o.body.trim() || undefined, spoiler: o.spoiler };
    setWatched(p => ({ ...p, [keyOf(m)]: w }));
    if (cloud && userId) {
      const { error } = await cloud.from("watched").upsert(wRow(w, userId), { onConflict: "user_id,media_type,tmdb_id" });
      return !error;
    }
    return true;
  }, [watched, setWatched, cloud, userId]);

  /** Quitar tu opinión: sigue marcada como vista, pero ya no la ve nadie */
  const removeOpinion = useCallback(async (m: { id: number; type: MediaType }) => {
    const prev = watched[keyOf(m)];
    if (!prev) return false;
    const w: WatchedItem = { ...prev, rating: undefined, reactions: [], body: undefined, spoiler: false };
    setWatched(p => ({ ...p, [keyOf(m)]: w }));
    if (cloud && userId) {
      const { error } = await cloud.from("watched").upsert(wRow(w, userId), { onConflict: "user_id,media_type,tmdb_id" });
      return !error;
    }
    return true;
  }, [watched, setWatched, cloud, userId]);

  const setProgress = useCallback((id: number, s: number, e: number) => {
    setProgressState(p => { const n = { ...p }; if (e <= 0 && s <= 1) delete n[id]; else n[id] = { s, e }; return n; });
    if (cloud && userId) {
      if (e <= 0 && s <= 1) cloud.from("progress").delete().eq("user_id", userId).eq("tmdb_id", id).then();
      else cloud.from("progress").upsert({ user_id: userId, tmdb_id: id, season: s, episode: e, updated_at: new Date().toISOString() }).then();
    }
  }, [setProgressState, cloud, userId]);

  // ─── Perfil público y amigos ────────────────────────────────────────────
  /** Guarda tu nombre y, si lo pasas, tu foto (null = quitarla). "noavatar": el nombre sí, la foto no (falta el SQL) */
  /** Por qué no se ha podido guardar el nombre, en palabras normales */
  const nameErrorText = (e: { code?: string; message?: string } | null): string => {
    if (!e) return tr("Revisa la conexión y vuelve a probar.");
    const m = `${e.code ?? ""} ${e.message ?? ""}`;
    if (/JWT|expired|401|PGRST301/i.test(m)) return tr("Tu sesión ha caducado. Sal de tu cuenta, vuelve a entrar y prueba otra vez.");
    if (/42P01|does not exist|PGRST205/i.test(m)) return tr("Falta un paso en Supabase: la tabla de nombres no existe (social.sql).");
    if (/42501|row-level security|permission denied/i.test(m)) return tr("Supabase no deja guardar (permisos). Vuelve a pegar social.sql.");
    if (/23514|check constraint/i.test(m)) return tr("El nombre tiene que tener entre 2 y 30 letras.");
    return tr("Error de Supabase: {0}", e.message ?? e.code);
  };
  const setPublicName = useCallback(async (name: string, photo?: string | null): Promise<true | "noavatar" | "taken" | { error: string }> => {
    if (!cloud || !userId) return { error: tr("No has entrado con tu cuenta.") };
    // Dos personas no pueden llamarse igual (nombres-unicos.sql)
    const { data: free } = await cloud.rpc("name_available", { n: name.trim() });
    if (free === false) return "taken";
    const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
    const row: Record<string, unknown> = { id: userId, name: name.trim(), hue };
    if (photo !== undefined) row.avatar = photo;
    let { error } = await cloud.from("public_profiles").upsert(row);
    if (error?.code === "23505") return "taken";
    if (error) console.warn("HYPE nombre", error);
    let result: true | "noavatar" | "taken" | { error: string } = error ? { error: nameErrorText(error) } : true;
    if (error && photo !== undefined) {
      delete row.avatar;
      ({ error } = await cloud.from("public_profiles").upsert(row));
      result = error?.code === "23505" ? "taken" : error ? { error: nameErrorText(error) } : "noavatar";
    }
    if (!error) setPublicNameState(name.trim());
    if (result === "taken") return result;
    if (result === true && photo !== undefined) setAvatarState(photo);
    return result;
  }, [cloud, userId, setAvatarState]);

  /** Aviso al móvil de la otra persona (seguir, solicitud, aceptar) */
  const socialPush = useCallback(async (to: string, kind: "follow" | "request" | "accept") => {
    if (!cloud) return;
    try {
      const { data } = await cloud.auth.getSession();
      const token = data.session?.access_token;
      if (token) await fetch("/api/social-push", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ to, kind }) });
    } catch { /* sin aviso, no pasa nada */ }
  }, [cloud]);
  /** Seguir: si su perfil es privado, se le manda una solicitud */
  const follow = useCallback(async (id: string): Promise<"followed" | "requested" | false> => {
    if (!cloud || !userId || id === userId) return false;
    const { data: p } = await cloud.from("public_profiles").select("is_private").eq("id", id).maybeSingle();
    if (p?.is_private) {
      setSentRequests(s => (s.includes(id) ? s : [...s, id]));
      const { error } = await cloud.from("follow_requests").insert({ from_user: userId, to_user: id });
      if (error && error.code !== "23505") { setSentRequests(s => s.filter(x => x !== id)); return false; }
      if (!error) socialPush(id, "request");
      return "requested";
    }
    setFollowing(f => (f.includes(id) ? f : [...f, id]));
    const { error } = await cloud.from("follows").insert({ follower: userId, followee: id });
    if (error && error.code !== "23505") { setFollowing(f => f.filter(x => x !== id)); return false; }
    if (!error) socialPush(id, "follow");
    return "followed";
  }, [cloud, userId, socialPush, setSentRequests]);
  const unfollow = useCallback(async (id: string) => {
    if (!cloud || !userId) return;
    setFollowing(f => f.filter(x => x !== id));
    await cloud.from("follows").delete().eq("follower", userId).eq("followee", id);
  }, [cloud, userId]);
  const cancelRequest = useCallback(async (id: string) => {
    if (!cloud || !userId) return;
    setSentRequests(s => s.filter(x => x !== id));
    await cloud.from("follow_requests").delete().eq("from_user", userId).eq("to_user", id);
  }, [cloud, userId, setSentRequests]);
  const answerRequest = useCallback(async (id: string, yes: boolean) => {
    if (!cloud || !userId) return false;
    setRequests(r => r.filter(x => x.id !== id));
    if (yes) {
      const { data, error } = await cloud.rpc("accept_follow", { requester: id });
      if (error || !data) return false;
      socialPush(id, "accept");
      return true;
    }
    await cloud.from("follow_requests").delete().eq("from_user", id).eq("to_user", userId);
    return true;
  }, [cloud, userId, socialPush]);
  const setPrivate = useCallback(async (p: boolean) => {
    if (!cloud || !userId) return false;
    const prev = isPrivate;
    setIsPrivateState(p);
    const { error } = await cloud.rpc("set_private", { p });
    if (error) { setIsPrivateState(prev); return false; }
    if (!p) { setRequests([]); }
    return true;
  }, [cloud, userId, isPrivate]);
  const openUser = useCallback((id: string) => {
    if (id === userId) { tab("ajustes"); return; }
    setUserView(id); go("usuario");
  }, [userId, go, tab]);

  const deleteAccount = useCallback(async () => {
    if (!cloud) return false;
    const token = (await cloud.auth.getSession()).data.session?.access_token;
    const r = await fetch("/api/delete-account", { method: "POST", headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
    if (!r || !r.ok) return false;
    try { Object.keys(localStorage).filter(k => k.startsWith("hype:")).forEach(k => localStorage.removeItem(k)); } catch { /* nada */ }
    await cloud.auth.signOut().catch(() => {});
    setRadar([]); setWatched({}); setMyPlatforms([]); setPlatformNames({}); setOnboarded(false); setPublicNameState(null); setFollowing([]); setAvatarState(null); setProgressState({}); setInbox([]); setKnownFollowers(null);
    setStack([]); setScreen("bienvenida");
    return true;
  }, [cloud, setRadar, setWatched, setMyPlatforms, setPlatformNames, setOnboarded]);

  const saveProfile = useCallback((ids: number[], names: Record<number, string>) => {
    if (cloud && userId) cloud.from("profiles").upsert({ id: userId, platforms: ids, platform_names: names, updated_at: new Date().toISOString() }).then();
  }, [cloud, userId]);

  const signUp = useCallback(async (email: string, password: string, name?: string): Promise<AuthResult> => {
    if (!cloud) return { ok: false };
    if (name?.trim()) {
      const { data: free } = await cloud.rpc("name_available", { n: name.trim() });
      if (free === false) return { ok: false, message: tr("Ya hay alguien que se llama «{0}». Elige otro nombre.", name.trim()) };
    }
    const { data, error } = await cloud.auth.signUp({ email, password, options: { emailRedirectTo: location.origin, data: name?.trim() ? { name: name.trim().slice(0, 30) } : undefined } });
    if (error) return { ok: false, message: authError(error.message) };
    if (data.user && data.user.identities?.length === 0) return { ok: false, message: tr("Ya hay una cuenta con ese correo. Entra con ella.") };
    if (!data.session) return { ok: true, needsConfirm: true };
    return { ok: true };
  }, [cloud]);

  const signIn = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    if (!cloud) return { ok: false };
    const { error } = await cloud.auth.signInWithPassword({ email, password });
    return error ? { ok: false, message: authError(error.message) } : { ok: true };
  }, [cloud]);

  const resetPassword = useCallback(async (email: string): Promise<AuthResult> => {
    if (!cloud) return { ok: false };
    const { error } = await cloud.auth.resetPasswordForEmail(email, { redirectTo: location.origin });
    return error ? { ok: false, message: authError(error.message) } : { ok: true };
  }, [cloud]);

  /** Token de la sesión, para llamar a las funciones del servidor (avisos de prueba) */
  const accessToken = useCallback(async () => (cloud ? (await cloud.auth.getSession()).data.session?.access_token ?? null : null), [cloud]);

  const finishOnboarding = useCallback((ids: number[], names: Record<number, string>) => {
    setMyPlatforms(ids);
    setPlatformNames(n => ({ ...n, ...names }));
    setOnboarded(true);
    saveProfile(ids, { ...platformNames, ...names });
    tab("inicio");
    setTimeout(() => joinPending.current(), 300);
  }, [setMyPlatforms, setPlatformNames, setOnboarded, tab, saveProfile, platformNames]);

  const resetAll = useCallback(async () => {
    if (cloud) await cloud.auth.signOut();
    setRadar([]);
    setWatched({});
    setPublicNameState(null);
    setAvatarState(null);
    setProgressState({});
    setInbox([]);
    setKnownFollowers(null);
    setFollowing([]);
    setMyPlatforms([]);
    setPlatformNames({});
    setOnboarded(false);
    setStack([]);
    setScreen("bienvenida");
  }, [setRadar, setWatched, setMyPlatforms, setPlatformNames, setOnboarded, cloud]);

  return {
    screen, go, tab, back, open, current,
    onboarded, finishOnboarding, resetAll, saveProfile,
    watched, markWatched, unmarkWatched, saveOpinion, removeOpinion, publicName, setPublicName, avatar, progress, setProgress,
    inbox, addInbox, markInboxRead, listId, setListId, refreshPlans, refreshNights, proposePlan, answerPlan, nightId, setNightId, seenLocal, personId, setPersonId, reminders, hasReminder, toggleReminder, prices, setPrices, onlyMine, setOnlyMine, following, follow, unfollow, cancelRequest, answerRequest, requests, sentRequests, isPrivate, setPrivate, userView, openUser, deleteAccount,
    isCloud: !!cloud, user, authReady, synced, signUp, signIn, resetPassword, accessToken, cloud,
    myPlatforms, setMyPlatforms, platformNames, setPlatformNames,
    radar, inRadar, addToRadar, removeFromRadar, checkRadar, avail,
    notice, notify, hideNotice, demo, showcase,
  };
}

export type HypeState = ReturnType<typeof useHypeState>;
const Ctx = createContext<HypeState | null>(null);

const HOME_ENTRY = { s: "inicio" as Screen, media: null, listId: null, personId: null, nightId: null, userView: null, scroll: { list: [], win: 0 } };
type NavEntry = { s: Screen; media: Media | null; listId: string | null; personId: number | null; nightId: string | null; userView: string | null; scroll: { list: number[]; win: number } };
/** Posición del scroll de la pantalla actual (las zonas con scroll y la ventana en el ordenador) */
function readScroll() {
  try { return { list: Array.from(document.querySelectorAll<HTMLElement>("main .scroll, .d-main .scroll")).map(e => e.scrollTop), win: window.scrollY }; } catch { return { list: [], win: 0 }; }
}
/** Al volver: el scroll que hay que recuperar (se aplica en cuanto la pantalla tiene contenido) */
export const pendingScroll: { v: { list: number[]; win: number } | null } = { v: null };
export function restoreScroll() {
  const want = pendingScroll.v; pendingScroll.v = null;
  if (!want) { try { window.scrollTo(0, 0); } catch { /* nada */ } return; }
  let tries = 0;
  const tick = () => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("main .scroll, .d-main .scroll"));
    let done = true;
    els.forEach((e, i) => { const y = want.list[i] ?? 0; if (y) { e.scrollTop = y; if (Math.abs(e.scrollTop - y) > 4) done = false; } });
    if (want.win) { window.scrollTo(0, want.win); if (Math.abs(window.scrollY - want.win) > 4) done = false; }
    if (!done && ++tries < 25) setTimeout(tick, 80);
  };
  requestAnimationFrame(tick);
}
/** Estado que no se pierde al ir a otra pantalla y volver */
const KEEP = new Map<string, unknown>();
export function useKeep<T>(key: string, init: T | (() => T)) {
  const [v, setV] = useState<T>(() => (KEEP.has(key) ? (KEEP.get(key) as T) : typeof init === "function" ? (init as () => T)() : init));
  useEffect(() => { KEEP.set(key, v); }, [key, v]);
  return [v, setV] as const;
}
export const clearKeep = () => KEEP.clear();
export const setKeep = (key: string, v: unknown) => KEEP.set(key, v);

export function HypeProvider({ children, showcase = false }: { children: ReactNode; showcase?: boolean }) {
  const s = useHypeState(showcase);
  return <Ctx.Provider value={s}>{children}</Ctx.Provider>;
}

export function useHype() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useHype debe usarse dentro de <HypeProvider>");
  return v;
}
