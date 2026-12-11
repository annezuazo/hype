import { TMDB_LANG, tr } from "./i18n";
// Acceso a TMDB a través de /api/tmdb (la función de Vercel que guarda la clave).
// Si la función no responde (sin clave, sin conexión o probando en local), usamos datos de ejemplo.

import type { Detail, Episode, Media, MediaType, Provider, WhereToWatch } from "./types";
import { demoResponse } from "./demo";

export const IMG = (path?: string | null, size: "w92" | "w185" | "w342" | "w780" | "w1280" = "w342") =>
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
  if (TMDB_LANG !== "es-ES" && !("language" in params)) q.set("language", TMDB_LANG);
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

// Logos oficiales de las plataformas (los da TMDB): los guardamos para pintarlos en cualquier sitio
const LOGOS_KEY = "hype:logos";
let logos: Record<number, string> = {};
try { logos = JSON.parse(localStorage.getItem(LOGOS_KEY) || "{}"); } catch { /* sin almacenamiento */ }
let logosTimer: ReturnType<typeof setTimeout> | undefined;
function rememberLogo(id: number, path?: string | null) {
  if (!path || logos[id] === path) return;
  logos[id] = path;
  clearTimeout(logosTimer);
  logosTimer = setTimeout(() => { try { localStorage.setItem(LOGOS_KEY, JSON.stringify(logos)); } catch { /* nada */ } }, 300);
}
export const logoFor = (id: number) => logos[id] ?? null;
export const hasLogos = (ids: number[]) => ids.every(id => logos[id]);

const toProvider = (p: any): Provider => { rememberLogo(p.provider_id, p.logo_path); return { id: p.provider_id, name: p.provider_name, logo: p.logo_path }; };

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
  const d = await tmdb(`${type}/${id}`, { append_to_response: "watch/providers,credits,videos", include_video_language: "es,en,null" });
  const vids: any[] = (d.videos?.results ?? []).filter((v: any) => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser"));
  const rank = (v: any) => (TMDB_LANG === "en-US" ? (v.iso_639_1 === "en" ? 0 : 6) : v.iso_639_1 === "es" ? (v.iso_3166_1 === "ES" ? 0 : 2) : 6) + (v.type === "Trailer" ? 0 : 1) + (v.official ? 0 : 0.5);
  const trailer = vids.sort((a, b) => rank(a) - rank(b))[0]?.key;
  const base = toMedia({ ...d, media_type: type }) as Media;
  return {
    ...base,
    genres: (d.genres ?? []).map((g: any) => g.name),
    runtime: d.runtime ?? (d.episode_run_time?.[0] || undefined),
    seasons: d.number_of_seasons,
    episodes: d.number_of_episodes ?? (d.number_of_seasons ? d.number_of_seasons * 8 : undefined),
    genreIds: (d.genres ?? []).map((g: any) => g.id),
    status: d.status,
    trailer,
    seasonList: type === "tv" ? (d.seasons ?? []).filter((x: any) => x.season_number > 0 && x.episode_count > 0).map((x: any) => ({ n: x.season_number, episodes: x.episode_count, air: x.air_date ?? undefined })) : undefined,
    nextEpisode: d.next_episode_to_air ? { s: d.next_episode_to_air.season_number, e: d.next_episode_to_air.episode_number, air: d.next_episode_to_air.air_date, name: d.next_episode_to_air.name } : undefined,
    lastEpisode: d.last_episode_to_air ? { s: d.last_episode_to_air.season_number, e: d.last_episode_to_air.episode_number, air: d.last_episode_to_air.air_date, name: d.last_episode_to_air.name } : undefined,
    release: type === "movie" ? d.release_date || undefined : undefined,
    castPeople: (d.credits?.cast ?? []).slice(0, 8).map((c: any) => ({ id: c.id, name: c.name })).filter((c: any) => c.id),
    directors: [...(d.created_by ?? []), ...(d.credits?.crew ?? []).filter((c: any) => c.job === "Director")].slice(0, 3).map((c: any) => ({ id: c.id, name: c.name })).filter((c: any) => c.id),
    cast: (d.credits?.cast ?? []).slice(0, 6).map((c: any) => c.name),
    where: toWhere(d["watch/providers"]?.results),
  };
}

export async function season(id: number, n: number): Promise<Episode[]> {
  const d = await tmdb(`tv/${id}/season/${n}`);
  return (d.episodes ?? []).map((e: any) => ({ n: e.episode_number, name: e.name || tr("Capítulo {0}", e.episode_number), runtime: e.runtime ?? undefined, air: e.air_date ?? undefined }));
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

export async function discover(opts: { type: MediaType; genres?: number[]; maxRuntime?: number; providers?: number[]; page?: number; yearFrom?: number; yearTo?: number; minRating?: number }): Promise<Media[]> {
  const dk = opts.type === "movie" ? "primary_release_date" : "first_air_date";
  const d = await tmdb(`discover/${opts.type}`, {
    [`${dk}.gte`]: opts.yearFrom ? `${opts.yearFrom}-01-01` : undefined,
    [`${dk}.lte`]: opts.yearTo ? `${opts.yearTo}-12-31` : undefined,
    "vote_average.gte": opts.minRating || undefined,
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

const ymd = (t: number) => new Date(t).toISOString().slice(0, 10);

/** Próximos estrenos: series que empiezan y pelis que llegan a plataformas en España (60 días) */
export async function upcoming(providers: number[]): Promise<(Media & { date: string })[]> {
  const from = ymd(Date.now()), to = ymd(Date.now() + 60 * 864e5);
  const prov = providers.length ? providers.join("|") : undefined;
  const [tv, mv] = await Promise.all([
    tmdb("discover/tv", { "first_air_date.gte": from, "first_air_date.lte": to, sort_by: "popularity.desc", with_watch_providers: prov, watch_region: REGION, "vote_count.gte": undefined }),
    tmdb("discover/movie", { "release_date.gte": from, "release_date.lte": to, region: REGION, with_release_type: "4|6", sort_by: "popularity.desc", with_watch_providers: prov, watch_region: REGION }),
  ]);
  const out: (Media & { date: string })[] = [];
  for (const r of tv.results ?? []) { const m = toMedia(r, "tv"); if (m && r.first_air_date) out.push({ ...m, date: r.first_air_date }); }
  for (const r of mv.results ?? []) { const m = toMedia(r, "movie"); if (m && r.release_date) out.push({ ...m, date: r.release_date }); }
  return out;
}

/** Todos los estrenos de un mes (series que empiezan y pelis que llegan a España), por fecha. «from» recorta el principio. */
export async function upcomingMonth(month: string, opts: { providers?: number[]; type?: "all" | MediaType; from?: string } = {}): Promise<(Media & { date: string })[]> {
  const [y, mo] = month.split("-").map(Number);
  const first = `${month}-01`, last = ymd(Date.UTC(y, mo, 0, 12));
  const from = opts.from && opts.from > first ? opts.from : first;
  if (from > last) return [];
  const prov = opts.providers?.length ? opts.providers.join("|") : undefined;
  const want = (t: MediaType) => !opts.type || opts.type === "all" || opts.type === t;
  const pages = [1, 2, 3];
  const [tv, mv] = await Promise.all([
    want("tv") ? Promise.all(pages.map(page => tmdb("discover/tv", { "first_air_date.gte": from, "first_air_date.lte": last, sort_by: "popularity.desc", with_watch_providers: prov, watch_region: REGION, page }).catch(() => ({ results: [] })))) : Promise.resolve([]),
    want("movie") ? Promise.all(pages.map(page => tmdb("discover/movie", { "release_date.gte": from, "release_date.lte": last, region: REGION, with_release_type: "4|6", sort_by: "popularity.desc", with_watch_providers: prov, watch_region: REGION, page }).catch(() => ({ results: [] })))) : Promise.resolve([]),
  ]);
  const seen = new Set<string>();
  const out: (Media & { date: string })[] = [];
  for (const r of tv.flatMap((d: any) => d.results ?? [])) { const m = toMedia(r, "tv"); const k = `tv-${r.id}`; if (m && r.first_air_date && !seen.has(k) && (m.poster || (r.popularity ?? 0) > 3)) { seen.add(k); out.push({ ...m, date: r.first_air_date }); } }
  for (const r of mv.flatMap((d: any) => d.results ?? [])) { const m = toMedia(r, "movie"); const k = `movie-${r.id}`; if (m && r.release_date && !seen.has(k)) { seen.add(k); out.push({ ...m, date: r.release_date }); } }
  return out.filter(m => m.date >= from && m.date <= last).sort((a, b) => a.date.localeCompare(b.date));
}

/** ¿Está en alguna de estas plataformas? (para el filtro de Buscar) */
export async function onPlatforms(m: { id: number; type: MediaType }, mine: number[]): Promise<boolean> {
  try { return (await whereToWatch(m.type, m.id)).stream.some(p => mine.includes(p.id)); } catch { return false; }
}

/** «Si te gustó esto…»: recomendaciones de TMDB */
export async function recommendations(type: MediaType, id: number): Promise<Media[]> {
  const d = await tmdb(`${type}/${id}/recommendations`);
  return (d.results ?? []).map((r: any) => toMedia(r, type)).filter(Boolean) as Media[];
}

export type PersonHit = { id: number; name: string; photo: string | null; dept?: string; knownFor: string[] };
export async function searchPeople(query: string): Promise<PersonHit[]> {
  if (!query.trim()) return [];
  const d = await tmdb("search/person", { query, include_adult: "false" });
  return (d.results ?? []).filter((p: any) => p.popularity > 0.5 || p.profile_path).slice(0, 12).map((p: any) => ({
    id: p.id, name: p.name, photo: p.profile_path ?? null, dept: p.known_for_department,
    knownFor: (p.known_for ?? []).map((k: any) => k.title ?? k.name).filter(Boolean).slice(0, 3),
  }));
}

export type PersonDetail = { id: number; name: string; photo: string | null; bio?: string; birthday?: string; place?: string; dept?: string; acting: Media[]; directing: Media[] };
export async function person(id: number): Promise<PersonDetail> {
  const d = await tmdb(`person/${id}`, { append_to_response: "combined_credits" });
  const rank = (a: any, b: any) => (b.vote_count ?? 0) - (a.vote_count ?? 0);
  const uniq = (arr: Media[]) => arr.filter((m, i) => arr.findIndex(x => x.id === m.id && x.type === m.type) === i);
  const cast = (d.combined_credits?.cast ?? []).filter((c: any) => !(c.genre_ids ?? []).some((g: number) => g === 10767 || g === 10763)).sort(rank);
  const crew = (d.combined_credits?.crew ?? []).filter((c: any) => c.job === "Director" || c.job === "Creator" || c.department === "Writing").sort(rank);
  return {
    id: d.id, name: d.name, photo: d.profile_path ?? null, bio: d.biography || undefined, birthday: d.birthday ?? undefined, place: d.place_of_birth ?? undefined, dept: d.known_for_department,
    acting: uniq(cast.map((r: any) => toMedia(r)).filter(Boolean) as Media[]).slice(0, 40),
    directing: uniq(crew.map((r: any) => toMedia(r)).filter(Boolean) as Media[]).slice(0, 30),
  };
}

// ─── Ir a la plataforma ─────────────────────────────────────────────────────
// TMDB no da el enlace exacto de cada título dentro de cada plataforma.
// En las que tienen buscador por enlace, abrimos la plataforma con el título ya buscado;
// en el resto, la página de TMDB "dónde ver", que enlaza al título en cada plataforma.
const SEARCH: [RegExp, (q: string) => string][] = [
  [/netflix/i, q => `https://www.netflix.com/search?q=${q}`],
  [/prime video|amazon video/i, q => `https://www.primevideo.com/search?phrase=${q}`],
  [/apple tv/i, q => `https://tv.apple.com/es/search?term=${q}`],
  [/disney/i, q => `https://www.disneyplus.com/es-es/search?q=${q}`],
  [/hbo|^max$/i, q => `https://play.hbomax.com/search?q=${q}`],
  [/filmin/i, q => `https://www.filmin.es/busqueda?q=${q}`],
];
// Las que no tienen buscador por enlace: abrimos la plataforma
const HOME: [RegExp, string][] = [
  [/movistar/i, "https://ver.movistarplus.es/"],
  [/skyshowtime/i, "https://www.skyshowtime.com/es"],
  [/atres/i, "https://www.atresplayer.com/"],
  [/rtve/i, "https://www.rtve.es/play/"],
  [/rakuten/i, "https://www.rakuten.tv/es"],
  [/pluto/i, "https://pluto.tv/es"],
  [/mubi/i, "https://mubi.com/es"],
  [/crunchyroll/i, "https://www.crunchyroll.com/es"],
];
/** Si abrimos la plataforma con el título buscado (true) o la página con todas las opciones (false) */
export const opensSearch = (p: Provider) => SEARCH.some(([r]) => r.test(p.name));

export function providerLink(p: Provider, title: string, fallback?: string): string | undefined {
  const hit = SEARCH.find(([r]) => r.test(p.name));
  if (hit) return hit[1](encodeURIComponent(title));
  return fallback ?? HOME.find(([r]) => r.test(p.name))?.[1];
}
