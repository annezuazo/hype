// Todas las categorías de TMDB, juntando las de pelis y las de series.
// Algunas solo existen en pelis (Terror, Romance…) o solo en series (Reality, Infantil…).
import type { MediaType } from "./types";
import { LANG } from "./i18n";

export type Category = {
  key: string;
  es: string; eu: string; en: string;
  movie?: number[];
  tv?: number[];
};

export const CATEGORIES: Category[] = [
  { key: "accion",     es: "Acción",           eu: "Ekintza",          en: "Action",          movie: [28],    tv: [10759] },
  { key: "thriller",   es: "Thriller",         eu: "Thrillerra",       en: "Thriller",        movie: [53],    tv: [80, 9648] },
  { key: "suspense",   es: "Suspense",         eu: "Suspensea",        en: "Suspense",        movie: [9648, 53], tv: [9648] },
  { key: "terror",     es: "Terror",           eu: "Beldurra",         en: "Horror",          movie: [27] },
  { key: "crimen",     es: "Crimen",           eu: "Krimena",          en: "Crime",           movie: [80],    tv: [80] },
  { key: "misterio",   es: "Misterio",         eu: "Misterioa",        en: "Mystery",         movie: [9648],  tv: [9648] },
  { key: "comedia",    es: "Comedia",          eu: "Komedia",          en: "Comedy",          movie: [35],    tv: [35] },
  { key: "drama",      es: "Drama",            eu: "Drama",            en: "Drama",           movie: [18],    tv: [18] },
  { key: "romance",    es: "Romance",          eu: "Amodioa",          en: "Romance",         movie: [10749] },
  { key: "cifi",       es: "Ciencia ficción",  eu: "Zientzia fikzioa", en: "Sci-fi",          movie: [878],   tv: [10765] },
  { key: "fantasia",   es: "Fantasía",         eu: "Fantasia",         en: "Fantasy",         movie: [14],    tv: [10765] },
  { key: "aventura",   es: "Aventura",         eu: "Abentura",         en: "Adventure",       movie: [12],    tv: [10759] },
  { key: "animacion",  es: "Animación",        eu: "Animazioa",        en: "Animation",       movie: [16],    tv: [16] },
  { key: "familia",    es: "Familia",          eu: "Familia",          en: "Family",          movie: [10751], tv: [10751] },
  { key: "infantil",   es: "Infantil",         eu: "Haurrentzat",      en: "Kids",            tv: [10762] },
  { key: "documental", es: "Documental",       eu: "Dokumentala",      en: "Documentary",     movie: [99],    tv: [99] },
  { key: "historia",   es: "Historia",         eu: "Historia",         en: "History",         movie: [36] },
  { key: "belica",     es: "Bélica",           eu: "Gerrakoa",         en: "War",             movie: [10752], tv: [10768] },
  { key: "musica",     es: "Música",           eu: "Musika",           en: "Music",           movie: [10402] },
  { key: "western",    es: "Western",          eu: "Westerna",         en: "Western",         movie: [37],    tv: [37] },
  { key: "reality",    es: "Reality",          eu: "Reality-a",        en: "Reality",         tv: [10764] },
  { key: "telenovela", es: "Telenovela",       eu: "Telenobela",       en: "Soap",            tv: [10766] },
  { key: "talk",       es: "Talk shows",       eu: "Elkarrizketa saioak", en: "Talk shows",   tv: [10767] },
];

export const catGenres = (c: Category, type: MediaType) => (type === "movie" ? c.movie : c.tv);
export const catFor = (type: MediaType) => CATEGORIES.filter(c => catGenres(c, type));
export const catByKey = (k: string | null | undefined) => CATEGORIES.find(c => c.key === k);

/** Nombre de la categoría en el idioma de la app */
export const catName = (c: Category | undefined | null) => (c ? (LANG === "eu" ? c.eu : LANG === "en" ? c.en : c.es) : "");
