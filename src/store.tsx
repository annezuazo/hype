import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Media, MediaType, Provider, RadarItem, Screen } from "./types";
import { isDemo, onDemoChange, whereToWatch } from "./api";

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

/** `showcase`: el móvil de la web de presentación (solo inicio y fichas, con datos aparte) */
function useHypeState(showcase: boolean) {
  const ns = showcase ? "hype-web" : "hype";
  const [onboarded, setOnboarded] = usePersistent("onboarded", false, ns);
  const [myPlatforms, setMyPlatforms] = usePersistent<number[]>("platforms", [], ns);
  const [platformNames, setPlatformNames] = usePersistent<Record<number, string>>("platform-names", {}, ns);
  const [radar, setRadar] = usePersistent<RadarItem[]>("radar", [], ns);

  // Navegación
  const [screen, setScreen] = useState<Screen>(showcase || onboarded ? "inicio" : "bienvenida");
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

  const addToRadar = useCallback((m: Media, stream: Provider[] = []) => {
    setRadar(p => (p.some(r => r.id === m.id && r.type === m.type) ? p : [
      { id: m.id, type: m.type, title: m.title, year: m.year, poster: m.poster, addedAt: Date.now(), seen: stream.map(s => s.id), checkedAt: Date.now() },
      ...p,
    ]));
    if (stream.length) setAvail(a => ({ ...a, [keyOf(m)]: stream }));
    notify({ title: "Añadida a tu radar", text: stream.length ? `«${m.title}» ya se puede ver. La tienes guardada.` : `Te avisamos en cuanto «${m.title}» llegue a una plataforma.` });
  }, [setRadar, notify]);

  const removeFromRadar = useCallback((m: { id: number; type: MediaType }) => {
    setRadar(p => p.filter(r => !(r.id === m.id && r.type === m.type)));
  }, [setRadar]);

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
  }, [radar, myPlatforms, setRadar, notify, tab]);

  const finishOnboarding = useCallback((ids: number[], names: Record<number, string>) => {
    setMyPlatforms(ids);
    setPlatformNames(n => ({ ...n, ...names }));
    setOnboarded(true);
    tab("inicio");
  }, [setMyPlatforms, setPlatformNames, setOnboarded, tab]);

  const resetAll = useCallback(() => {
    setRadar([]);
    setMyPlatforms([]);
    setOnboarded(false);
    setStack([]);
    setScreen("bienvenida");
  }, [setRadar, setMyPlatforms, setOnboarded]);

  return {
    screen, go, tab, back, open, current,
    onboarded, finishOnboarding, resetAll,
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
