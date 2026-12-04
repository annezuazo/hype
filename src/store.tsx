import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Media, MediaType, Provider, RadarItem, Screen } from "./types";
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

export type Notice = { title?: string; text: string; onTap?: () => void; ms?: number; id?: number; poster?: string | null; provider?: Provider };
export const keyOf = (m: { id: number; type: MediaType }) => `${m.type}-${m.id}`;
export type AuthResult = { ok: boolean; message?: string; needsConfirm?: boolean };

const toRow = (r: RadarItem, userId: string) => ({
  user_id: userId, tmdb_id: r.id, media_type: r.type, title: r.title, year: r.year ?? null, poster: r.poster ?? null,
  seen: r.seen, added_at: new Date(r.addedAt).toISOString(), checked_at: r.checkedAt ? new Date(r.checkedAt).toISOString() : null,
});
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

  // Cuentas (solo en la app, nunca en el móvil de la web)
  const cloud = showcase ? null : cloudClient;
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!cloud);
  const [synced, setSynced] = useState(false);
  const bootWithSession = useRef(false);
  const pendingRadar = useRef(false);

  // Navegación
  const [screen, setScreen] = useState<Screen>(showcase || (!cloud && onboarded) ? "inicio" : "bienvenida");
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const [, setStack] = useState<Screen[]>([]);
  const [current, setCurrent] = useState<Media | null>(null);

  const go = useCallback((s: Screen) => {
    const from = screenRef.current;
    screenRef.current = s;
    setStack(p => [...p, from].slice(-30));
    setScreen(s);
  }, []);
  const tab = useCallback((s: Screen) => { setStack([]); setScreen(s); }, []);
  const back = useCallback(() => {
    setStack(p => {
      const n = [...p];
      setScreen(n.pop() ?? "inicio");
      return n;
    });
  }, []);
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
    notify({ title: "Añadida a tu radar", text: stream.length ? `«${m.title}» ya se puede ver. La tienes guardada.` : `Te avisamos en cuanto «${m.title}» llegue a una plataforma.` });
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
    if (arrivals.length) {
      const first = arrivals[0];
      notify({
        title: "¡HYPE! Ya está",
        text: arrivals.length === 1
          ? `«${first.item.title}» acaba de llegar a ${first.prov.name}.`
          : `«${first.item.title}» y ${arrivals.length - 1} más acaban de llegar a tus plataformas.`,
        onTap: () => tab("radar"),
        ms: 7000,
      });
    }
  }, [radar, myPlatforms, setRadar, notify, tab, cloud, userId]);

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
    const wantsRadar = (u: string) => new URL(u, location.origin).searchParams.get("ir") === "radar";
    if (wantsRadar(location.href)) { history.replaceState(null, "", "/"); pendingRadar.current = true; }
    const onMsg = (e: MessageEvent) => { if (e.data?.type === "hype-open" && wantsRadar(e.data.url)) tab("radar"); };
    navigator.serviceWorker?.addEventListener("message", onMsg);
    return () => navigator.serviceWorker?.removeEventListener("message", onMsg);
  }, [showcase, tab]);

  // Al entrar: descarga tus datos (o sube los del móvil si la cuenta es nueva)
  useEffect(() => {
    if (!cloud || !userId) { setSynced(false); return; }
    const db = cloud;
    let cancelled = false;
    (async () => {
      const [{ data: profile, error: e1 }, { data: rows, error: e2 }] = await Promise.all([
        db.from("profiles").select("platforms, platform_names").eq("id", userId).maybeSingle(),
        db.from("radar").select("*").order("added_at", { ascending: false }),
      ]);
      if (cancelled) return;
      if (e1 || e2) {
        notify({ title: "Sin conexión", text: "No hemos podido cargar tus datos. Revisa la conexión." });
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
      if (!isNew && pendingRadar.current) { pendingRadar.current = false; setStack([]); setScreen("radar"); }
      bootWithSession.current = false;
    })();
    return () => { cancelled = true; };
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveProfile = useCallback((ids: number[], names: Record<number, string>) => {
    if (cloud && userId) cloud.from("profiles").upsert({ id: userId, platforms: ids, platform_names: names, updated_at: new Date().toISOString() }).then();
  }, [cloud, userId]);

  const signUp = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    if (!cloud) return { ok: false };
    const { data, error } = await cloud.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } });
    if (error) return { ok: false, message: authError(error.message) };
    if (data.user && data.user.identities?.length === 0) return { ok: false, message: "Ya hay una cuenta con ese correo. Entra con ella." };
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
  }, [setMyPlatforms, setPlatformNames, setOnboarded, tab, saveProfile, platformNames]);

  const resetAll = useCallback(async () => {
    if (cloud) await cloud.auth.signOut();
    setRadar([]);
    setMyPlatforms([]);
    setPlatformNames({});
    setOnboarded(false);
    setStack([]);
    setScreen("bienvenida");
  }, [setRadar, setMyPlatforms, setPlatformNames, setOnboarded, cloud]);

  return {
    screen, go, tab, back, open, current,
    onboarded, finishOnboarding, resetAll, saveProfile,
    isCloud: !!cloud, user, authReady, synced, signUp, signIn, resetPassword, accessToken, cloud,
    myPlatforms, setMyPlatforms, platformNames, setPlatformNames,
    radar, inRadar, addToRadar, removeFromRadar, checkRadar, avail,
    notice, notify, hideNotice, demo, showcase,
  };
}

export type HypeState = ReturnType<typeof useHypeState>;
const Ctx = createContext<HypeState | null>(null);

export function HypeProvider({ children, showcase = false }: { children: ReactNode; showcase?: boolean }) {
  const s = useHypeState(showcase);
  return <Ctx.Provider value={s}>{children}</Ctx.Provider>;
}

export function useHype() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useHype debe usarse dentro de <HypeProvider>");
  return v;
}
