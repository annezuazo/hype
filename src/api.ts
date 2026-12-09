// Acceso a TMDB a través de /api/tmdb (la función de Vercel que guarda la clave).
// Si la función no responde (sin clave, sin conexión o probando en local), usamos datos de ejemplo.

import type { Detail, Media, MediaType, Provider, WhereToWatch } from "./types";
import { demoResponse } from "./demo";

export const IMG = (path?: string | null, size: "w92" | "w185" | "w342" | "w780" = "w342") =>
  path ? `https://image.tmdb.org/t/p/${size}${path}` : null;

export const REGION = "ES";

let demo = false;
const listeners = new Set<(d: boolean) => void>();
export const isDemo = () => demo;
export function onDemoChange(fn: (d: boolean) => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
function setDemo(d: boolean) {
  if (d !== demo) { demo = d; listeners.forEach(l => l(d)); }
}

const cache = new Map<string, unknown>();

async function tmdb<T = any>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
  const q = new URLSearchParams({ path });
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") q.set(k, String(v));
  const key = q.toString();
  if (cache.has(key)) return cache.get(key) as T;
  try {
    if (demo) throw new Error("demo");
    const r = await fetch(`/api/tmdb?${key}`);
    const type = r.headers.get("content-type") || "";
    if (!r.ok || !type.includes("json")) throw new Error(String(r.status));
    const data = (await r.json()) as T;
    cache.set(key, data);
    return data;
  } catch {
    setDemo(true);
    const data = demoResponse(path, params) as T;
    cache.set(key, data);
    return data;
  }
}

// ─── Normalizar lo que devuelve TMDB ────────────────────────────────────────

function toMedia(r: any, fallbackType?: MediaType): Media | null {
  const type: MediaType | undefined = r.media_type === "movie" || r.media_type === "tv" ? r.media_type : fallbackType;
  if (!type) return null; // personas, etc.
  const date: string | undefined = type === "movie" ? r.release_date : r.first_air_date;
  return {
    id: r.id,
    type,
    title: type === "movie" ? r.title : r.name,
    year: date ? date.slice(0, 4) : undefined,
    poster: r.poster_path,
    backdrop: r.backdrop_path,
    overview: r.overview,
    rating: typeof r.vote_average === "number" ? Math.round(r.vote_average * 10) / 10 : undefined,
    genreIds: r.genre_ids,
  };
}

const toProvider = (p: any): Provider => ({ id: p.provider_id, name: p.provider_name, logo: p.logo_path });

// Variantes que repiten la misma plataforma ("con anuncios", "Amazon Channel"…).
// Solo se ocultan en la web de presentación (cleanProviders); la app las muestra todas.
const VARIANT = /(with ads|amazon channel|apple tv channel|standard with ads|basic with ads)/i;
export function cleanProviders(list: Provider[]): Provider[] {
  const main = list.filter(p => !VARIANT.test(p.name));
  return main.length ? main : list;
}

function toWhere(results: any): WhereToWatch {
  const es = results?.[REGION] ?? {};
  const uniq = (arr: Provider[]) => arr.filter((p, i) => arr.findIndex(x => x.id === p.id) === i);
  return {
    stream: uniq([...(es.flatrate ?? []), ...(es.free ?? []), ...(es.ads ?? [])].map(toProvider)),
    rent: uniq((es.rent ?? []).map(toProvider)),
    buy: uniq((es.buy ?? []).map(toProvider)),
    link: es.link,
  };
}

// ─── Consultas que usa la app ───────────────────────────────────────────────

export async function trending(type: "all" | MediaType = "all"): Promise<Media[]> {
  const d = await tmdb(`trending/${type}/week`);
  return (d.results ?? []).map((r: any) => toMedia(r, type === "all" ? undefined : type)).filter(Boolean) as Media[];
}

export async function search(query: string): Promise<Media[]> {
  if (!query.trim()) return [];
  const d = await tmdb("search/multi", { query, include_adult: "false" });
  return (d.results ?? []).map((r: any) => toMedia(r)).filter(Boolean) as Media[];
}

export async function details(type: MediaType, id: number): Promise<Detail> {
  const d = await tmdb(`${type}/${id}`, { append_to_response: "watch/providers,credits" });
  const base = toMedia({ ...d, media_type: type }) as Media;
  return {
    ...base,
    genres: (d.genres ?? []).map((g: any) => g.name),
    runtime: d.runtime ?? (d.episode_run_time?.[0] || undefined),
    seasons: d.number_of_seasons,
    episodes: d.number_of_episodes ?? (d.number_of_seasons ? d.number_of_seasons * 8 : undefined),
    genreIds: (d.genres ?? []).map((g: any) => g.id),
    status: d.status,
    cast: (d.credits?.cast ?? []).slice(0, 6).map((c: any) => c.name),
    where: toWhere(d["watch/providers"]?.results),
  };
}

export async function whereToWatch(type: MediaType, id: number): Promise<WhereToWatch> {
  const d = await tmdb(`${type}/${id}/watch/providers`);
  return toWhere(d.results);
}

export async function platforms(): Promise<Provider[]> {
  const [tv, mv] = await Promise.all([
    tmdb("watch/providers/tv", { watch_region: REGION }),
    tmdb("watch/providers/movie", { watch_region: REGION }),
  ]);
  const all: any[] = [...(tv.results ?? []), ...(mv.results ?? [])];
  const seen = new Set<number>();
  return all
    .filter(p => (seen.has(p.provider_id) ? false : (seen.add(p.provider_id), true)))
    .sort((a, b) => (a.display_priorities?.[REGION] ?? a.display_priority ?? 99) - (b.display_priorities?.[REGION] ?? b.display_priority ?? 99))
    .map(toProvider);
}

export async function discover(opts: { type: MediaType; genres?: number[]; maxRuntime?: number; providers?: number[]; page?: number }): Promise<Media[]> {
  const d = await tmdb(`discover/${opts.type}`, {
    with_genres: opts.genres?.join("|"),
    "with_runtime.lte": opts.type === "movie" ? opts.maxRuntime : undefined,
    with_watch_providers: opts.providers?.length ? opts.providers.join("|") : undefined,
    watch_region: REGION,
    with_watch_monetization_types: opts.providers?.length ? "flatrate|free|ads" : undefined,
    sort_by: "popularity.desc",
    "vote_count.gte": opts.type === "movie" ? 150 : 40,
    page: opts.page ?? 1,
  });
  return (d.results ?? []).map((r: any) => toMedia(r, opts.type)).filter(Boolean) as Media[];
}

// ─── Ir a la plataforma ─────────────────────────────────────────────────────
// TMDB no da el enlace exacto de cada título dentro de cada plataforma.
// En las que tienen buscador por enlace, abrimos la plataforma con el título ya buscado;
// en el resto, la página de TMDB "dónde ver", que enlaza al título en cada plataforma.
const SEARCH: [RegExp, (q: string) => string][] = [
  [/netflix/i, q => `https://www.netflix.com/search?q=${q}`],
  [/prime video|amazon video/i, q => `https://www.primevideo.com/search?phrase=${q}`],
  [/apple tv/i, q => `https://tv.apple.com/es/search?term=${q}`],
];

export function providerLink(p: Provider, title: string, fallback?: string): string | undefined {
  const hit = SEARCH.find(([r]) => r.test(p.name));
  if (hit) return hit[1](encodeURIComponent(title));
  return fallback;
}
