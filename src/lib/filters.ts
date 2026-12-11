import { tr } from "../i18n";
// Filtros de Buscar (los usan el móvil y el ordenador)
import { discover, onPlatforms, search, trending } from "../api";
import { catByKey, catGenres } from "../genres";
import type { Media, MediaType } from "../types";

export type Filters = { type: "all" | MediaType; cats: string[]; years: string | null; minRating: number; maxRuntime: number };
export const NO_FILTERS: Filters = { type: "all", cats: [], years: null, minRating: 0, maxRuntime: 0 };
export const YEARS: { key: string; label: string; from?: number; to?: number }[] = [
  { key: "nuevo", label: tr("Este año y el pasado"), from: new Date().getFullYear() - 1 },
  { key: "2020", label: tr("Años 2020"), from: 2020, to: 2029 },
  { key: "2010", label: tr("Años 2010"), from: 2010, to: 2019 },
  { key: "2000", label: tr("Años 2000"), from: 2000, to: 2009 },
  { key: "clasico", label: tr("Clásicos (antes del 2000)"), to: 1999 },
];
export const RATINGS = [{ v: 0, label: tr("Cualquiera") }, { v: 6, label: "+6" }, { v: 7, label: "+7" }, { v: 8, label: "+8" }];
export const RUNTIMES = [{ v: 0, label: tr("Me da igual") }, { v: 100, label: tr("Menos de 1 h 40") }, { v: 120, label: tr("Menos de 2 h") }];

/** Cuántos filtros hay puestos (sin contar «solo mis plataformas») */
export const countFilters = (f: Filters) => Number(f.type !== "all") + f.cats.length + Number(!!f.years) + Number(!!f.minRating) + Number(!!f.maxRuntime);

/** Busca con el texto y los filtros. Sin texto ni filtros: lo que más se ve. */
export async function runSearch(q: string, f: Filters, mine: number[] | null, page = 1): Promise<Media[]> {
  const y = YEARS.find(x => x.key === f.years);
  const types: MediaType[] = f.type === "all" ? ["tv", "movie"] : [f.type];
  let list: Media[];
  if (q.trim()) {
    list = page > 1 ? [] : await search(q.trim());
    list = list.filter(m => (f.type === "all" || m.type === f.type)
      && (!y || (m.year && (!y.from || Number(m.year) >= y.from) && (!y.to || Number(m.year) <= y.to)))
      && (!f.minRating || (m.rating ?? 0) >= f.minRating)
      && (!f.cats.length || f.cats.some(k => { const c = catByKey(k); return c && (catGenres(c, m.type) ?? []).some(g => m.genreIds?.includes(g)); })));
  } else if (countFilters(f) || mine) {
    const lists = await Promise.all(types.map(t => {
      const genres = [...new Set(f.cats.flatMap(k => { const c = catByKey(k); return c ? catGenres(c, t) ?? [] : []; }))];
      if (f.cats.length && !genres.length) return Promise.resolve([] as Media[]);
      return discover({ type: t, genres: genres.length ? genres : undefined, providers: mine ?? undefined, page, yearFrom: y?.from, yearTo: y?.to, minRating: f.minRating || undefined, maxRuntime: t === "movie" && f.maxRuntime ? f.maxRuntime : undefined });
    }));
    list = lists.flat().sort(() => 0);
    // Intercalar series y pelis
    if (lists.length === 2) { list = []; for (let i = 0; i < Math.max(lists[0].length, lists[1].length); i++) { if (lists[0][i]) list.push(lists[0][i]); if (lists[1][i]) list.push(lists[1][i]); } }
    return list;
  } else {
    list = page > 1 ? [] : await trending(f.type === "all" ? "all" : f.type);
  }
  if (mine && list.length) {
    const ok = await Promise.all(list.slice(0, 40).map(m => onPlatforms(m, mine)));
    list = list.slice(0, 40).filter((_, i) => ok[i]);
  }
  return list;
}
