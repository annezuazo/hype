// Datos de EJEMPLO, inventados, con la misma forma que las respuestas de TMDB.
// Se usan solo cuando /api/tmdb no responde (todavía no hay clave en Vercel, o probando en local).

const P = {
  netflix: { provider_id: 8, provider_name: "Netflix", logo_path: null },
  prime: { provider_id: 119, provider_name: "Amazon Prime Video", logo_path: null },
  disney: { provider_id: 337, provider_name: "Disney Plus", logo_path: null },
  max: { provider_id: 1899, provider_name: "Max", logo_path: null },
  movistar: { provider_id: 149, provider_name: "Movistar Plus+", logo_path: null },
  apple: { provider_id: 350, provider_name: "Apple TV+", logo_path: null },
  filmin: { provider_id: 63, provider_name: "Filmin", logo_path: null },
  sky: { provider_id: 1773, provider_name: "SkyShowtime", logo_path: null },
  rakuten: { provider_id: 35, provider_name: "Rakuten TV", logo_path: null },
  atres: { provider_id: 62, provider_name: "Atresplayer", logo_path: null },
};
const PROVIDERS = Object.values(P);

const GENRES: Record<number, string> = {
  28: "Acción", 12: "Aventura", 16: "Animación", 35: "Comedia", 80: "Crimen", 18: "Drama", 10751: "Familia", 14: "Fantasía",
  27: "Terror", 9648: "Misterio", 10749: "Romance", 878: "Ciencia ficción", 53: "Suspense", 10759: "Acción y aventura",
  10765: "Sci-Fi y fantasía", 10762: "Infantil",
};

type Fx = {
  id: number; t: "movie" | "tv"; title: string; year: string; genres: number[]; rating: number; runtime?: number; seasons?: number;
  overview: string; stream: (keyof typeof P)[]; rent?: (keyof typeof P)[]; cast: string[]; arrives?: keyof typeof P;
};

const FX: Fx[] = [
  { id: 900001, t: "tv", title: "Mareas", year: "2026", genres: [18, 9648], rating: 8.4, seasons: 2, stream: ["netflix"], cast: ["Irati Lasa", "Bruno Céspedes"], overview: "En un pueblo de la costa, una surfista descubre que la marea esconde algo más que olas." },
  { id: 900002, t: "movie", title: "Medianoche en el puerto", year: "2025", genres: [53, 80], rating: 7.6, runtime: 104, stream: ["max"], rent: ["rakuten"], cast: ["Nora Vidal", "Teo Arriaga"], overview: "Una estibadora tiene una noche para demostrar que no robó el contenedor equivocado." },
  { id: 900003, t: "movie", title: "Risas de verano", year: "2026", genres: [35, 10749], rating: 6.9, runtime: 88, stream: ["prime"], cast: ["Lucía Ferrán", "Mikel Oyarzun"], overview: "Dos desconocidos comparten por error el mismo piso de vacaciones en Zarautz." },
  { id: 900004, t: "tv", title: "Órbita 9", year: "2025", genres: [10765, 18], rating: 8.1, seasons: 3, stream: ["apple"], cast: ["Hugo Lander", "Sara Bielsa"], overview: "La tripulación de una estación espacial empieza a recibir mensajes de sí misma desde el futuro." },
  { id: 900005, t: "movie", title: "La casa del fondo", year: "2024", genres: [27, 9648], rating: 7.2, runtime: 97, stream: ["filmin"], cast: ["Amaia Goñi"], overview: "Una familia hereda una casa en el monte y una regla: nunca abrir la puerta del fondo." },
  { id: 900006, t: "tv", title: "Cuadrilla", year: "2026", genres: [35], rating: 8.7, seasons: 1, stream: [], arrives: "netflix", cast: ["Jone Etxeberria", "Paco Robles"], overview: "Seis amigos de toda la vida montan un bar en las fiestas del pueblo. Qué podría salir mal." },
  { id: 900007, t: "movie", title: "Volar bajo", year: "2025", genres: [28, 12], rating: 7.0, runtime: 118, stream: ["disney"], cast: ["Álex Marín"], overview: "Un piloto de drones de carreras se ve metido en un golpe imposible." },
  { id: 900008, t: "tv", title: "El último verano", year: "2024", genres: [18, 10749], rating: 7.9, seasons: 2, stream: ["movistar"], cast: ["Inés Castelar"], overview: "Tres hermanas vuelven a la casa familiar para venderla… y nada sale según lo previsto." },
  { id: 900009, t: "movie", title: "Pequeño gigante", year: "2026", genres: [16, 10751], rating: 7.4, runtime: 92, stream: ["disney", "sky"], cast: ["(voz) Leire Azkue"], overview: "Un robot de juguete se escapa de la fábrica para conocer el mar." },
  { id: 900010, t: "tv", title: "Código Bilbao", year: "2025", genres: [80, 9648], rating: 8.0, seasons: 2, stream: ["atres"], cast: ["Unai Garaio"], overview: "Una hacker y un ertzaina veterano persiguen a un ladrón que solo roba en días de lluvia." },
  { id: 900011, t: "movie", title: "Todo el ruido", year: "2026", genres: [18], rating: 8.2, runtime: 112, stream: [], rent: ["rakuten", "apple"], cast: ["Elena Sastre"], overview: "Una directora de orquesta pierde el oído a dos semanas del concierto de su vida." },
  { id: 900012, t: "tv", title: "Planeta Pizza", year: "2026", genres: [16, 35, 10762], rating: 7.1, seasons: 4, stream: ["netflix", "prime"], cast: ["(voz) Rober Quintana"], overview: "Una nave repartidora entrega pizzas por toda la galaxia. Puntual, nunca." },
];

let visits = 0;
try {
  visits = Number(localStorage.getItem("hype:demo-visits") || "0") + 1;
  localStorage.setItem("hype:demo-visits", String(visits));
} catch { /* nada */ }

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function streamOf(f: Fx) {
  // Ejemplo de "llegada": a partir de la segunda vez que abres la app, Cuadrilla aparece en Netflix
  return f.arrives && visits > 1 ? [...f.stream, f.arrives] : f.stream;
}

function raw(f: Fx) {
  return {
    id: f.id, media_type: f.t, overview: f.overview, vote_average: f.rating, genre_ids: f.genres,
    poster_path: null, backdrop_path: null,
    ...(f.t === "movie" ? { title: f.title, release_date: `${f.year}-01-01` } : { name: f.title, first_air_date: `${f.year}-01-01` }),
  };
}

function providers(f: Fx) {
  return { ES: { link: undefined, flatrate: streamOf(f).map(k => P[k]), rent: (f.rent ?? []).map(k => P[k]) } };
}

export function demoResponse(path: string, params: Record<string, string | number | undefined>): unknown {
  let m: RegExpMatchArray | null;
  if ((m = path.match(/^trending\/(all|movie|tv)\//))) {
    return { results: FX.filter(f => m![1] === "all" || f.t === m![1]).map(raw) };
  }
  if (path.startsWith("search/") && path !== "search/person") {
    const q = norm(String(params.query ?? ""));
    return { results: FX.filter(f => norm(f.title).includes(q) || norm(f.overview).includes(q)).map(raw) };
  }
  if ((m = path.match(/^(movie|tv)\/(\d+)\/watch\/providers$/))) {
    const f = FX.find(x => x.id === Number(m![2]));
    return { results: f ? providers(f) : {} };
  }
  if ((m = path.match(/^(movie|tv)\/(\d+)$/))) {
    const f = FX.find(x => x.id === Number(m![2]));
    if (!f) return {};
    return {
      ...raw(f), genres: f.genres.map(g => ({ id: g, name: GENRES[g] ?? "" })), runtime: f.runtime, number_of_seasons: f.seasons,
      credits: { cast: f.cast.map((name, i) => ({ name, id: name === "Irati Lasa" ? 7001 : name === "Bruno Céspedes" ? 7002 : 7100 + f.id % 97 * 10 + i })) }, "watch/providers": { results: providers(f) },
      ...(f.t === "tv" && f.id % 4 === 1 ? {
        next_episode_to_air: { season_number: f.seasons, episode_number: 3, air_date: new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10), name: "Pleamar" },
        last_episode_to_air: { season_number: f.seasons, episode_number: 2, air_date: new Date(Date.now() - 864e5).toISOString().slice(0, 10), name: "Bajamar" },
      } : {}),
      videos: { results: [{ site: "YouTube", type: "Trailer", key: "aqz-KE-bpKQ", iso_639_1: "es", official: true }] },
      seasons: f.seasons ? Array.from({ length: f.seasons }, (_, i) => ({ season_number: i + 1, episode_count: 8, air_date: `${Number(f.year) - f.seasons! + 1 + i}-01-10` })) : undefined,
    };
  }
  if ((m = path.match(/^tv\/(\d+)\/season\/(\d+)$/))) {
    const names = ["El comienzo", "Mar de fondo", "Lo que no se dice", "Resaca", "La otra orilla", "Marea alta", "Sin vuelta atrás", "Final"];
    return { episodes: names.map((name, i) => ({ episode_number: i + 1, name, runtime: 44 + (i % 3) * 4, air_date: "2025-01-10" })) };
  }
  if ((m = path.match(/^(movie|tv)\/(\d+)\/recommendations$/))) {
    return { results: FX.filter(f => f.id !== Number(m![2])).slice(0, 8).map(raw) };
  }
  if (path === "search/person") {
    const q = norm(String(params.query ?? ""));
    const people = [{ id: 7001, name: "Irati Lasa", known_for_department: "Acting", popularity: 9, known_for: [{ name: "Mareas" }] }, { id: 7002, name: "Bruno Céspedes", known_for_department: "Acting", popularity: 7, known_for: [{ name: "Mareas" }] }];
    return { results: people.filter(p => norm(p.name).includes(q)) };
  }
  if ((m = path.match(/^person\/(\d+)$/))) {
    return { id: Number(m[1]), name: Number(m[1]) === 7001 ? "Irati Lasa" : "Bruno Céspedes", biography: "Actriz vasca conocida por sus papeles en series de misterio.", birthday: "1994-03-02", place_of_birth: "Donostia", known_for_department: "Acting",
      combined_credits: { cast: FX.slice(0, 6).map(f => ({ ...raw(f), media_type: f.t, vote_count: 100 })), crew: [] } };
  }
  if (path.startsWith("watch/providers/")) {
    return { results: PROVIDERS.map((p, i) => ({ ...p, display_priorities: { ES: i } })) };
  }
  if ((m = path.match(/^discover\/(movie|tv)$/))) {
    const genres = String(params.with_genres ?? "").split("|").filter(Boolean).map(Number);
    const provs = String(params.with_watch_providers ?? "").split("|").filter(Boolean).map(Number);
    const maxRt = Number(params["with_runtime.lte"] ?? 0);
    const out = FX.filter(f => f.t === m![1])
      .filter(f => !genres.length || f.genres.some(g => genres.includes(g)))
      .filter(f => !maxRt || !f.runtime || f.runtime <= maxRt)
      .filter(f => !provs.length || streamOf(f).some(k => provs.includes(P[k].provider_id)));
    if (Number(params.page ?? 1) > 1) return { results: [] };
    // Próximos estrenos: fechas repartidas dentro del mes que se pide
    const dk = m[1] === "movie" ? "release_date" : "first_air_date";
    const gte = params[`${dk}.gte`] as string | undefined, lte = params[`${dk}.lte`] as string | undefined;
    if (gte && lte) {
      const a = Date.parse(gte + "T12:00:00Z"), b = Date.parse(lte + "T12:00:00Z");
      return { results: out.map((f, i) => ({ ...raw(f), [dk]: new Date(Math.min(b, a + ((i * 5 + (m![1] === "movie" ? 2 : 0)) % 28) * 864e5)).toISOString().slice(0, 10) })) };
    }
    return { results: out.map(raw) };
  }
  return { results: [] };
}
