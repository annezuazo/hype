export type MediaType = "movie" | "tv";

export interface Media {
  id: number;
  type: MediaType;
  title: string;
  year?: string;
  poster?: string | null;
  backdrop?: string | null;
  overview?: string;
  rating?: number;
  genreIds?: number[];
}

export interface Provider {
  id: number;
  name: string;
  logo?: string | null;
}

export interface WhereToWatch {
  stream: Provider[]; // incluido en la suscripción (o gratis / con anuncios)
  rent: Provider[];
  buy: Provider[];
  link?: string;
}

export interface Detail extends Media {
  genres: string[];
  runtime?: number; // minutos (pelis)
  seasons?: number; // series
  episodes?: number; // series
  status?: string;
  /** Vídeo de YouTube del tráiler */
  trailer?: string;
  /** Temporadas (sin especiales) con su número de capítulos */
  seasonList?: { n: number; episodes: number; air?: string }[];
  nextEpisode?: { s: number; e: number; air?: string; name?: string };
  lastEpisode?: { s: number; e: number; air?: string; name?: string };
  release?: string;
  cast: string[];
  castPeople?: { id: number; name: string }[];
  directors?: { id: number; name: string }[];
  where: WhereToWatch;
}

export interface Episode { n: number; name: string; runtime?: number; air?: string }

export interface Reminder { id: number; type: MediaType; title: string; poster?: string | null; date: string; label: string }

export interface InboxItem {
  id: string;
  kind: "llega" | "capitulo" | "estreno" | "seguidor" | "lista" | "plan" | "respuesta" | "noche" | "valorar";
  title: string;
  text: string;
  at: number;
  read?: boolean;
  poster?: string | null;
  media?: { id: number; type: MediaType; title: string; poster?: string | null };
  provider?: Provider;
  /** «¿La vemos juntos?» */
  planId?: number;
  nightId?: string;
  answer?: "si" | "no";
  listId?: string | null;
  who?: { id: string; name: string; hue: number; avatar?: string | null };
}

export interface RadarItem {
  id: number;
  type: MediaType;
  title: string;
  year?: string;
  poster?: string | null;
  addedAt: number;
  /** plataformas de streaming donde estaba la última vez que miramos */
  seen: number[];
  checkedAt?: number;
}

export type Screen = "bienvenida" | "cuenta" | "plataformas" | "inicio" | "buscar" | "detalle" | "quevemos" | "radar" | "ajustes" | "config"
  | "opiniones" | "wrapped" | "match" | "amigos" | "vistos" | "perfil" | "calendario" | "avisos" | "listas" | "lista" | "compensa" | "noche-crear" | "noche" | "persona" | "usuario";

/** Algo que has visto (y, si le pones nota, tu opinión pública) */
export interface WatchedItem {
  id: number;
  type: MediaType;
  title: string;
  year?: string;
  poster?: string | null;
  minutes: number;
  genres: number[];
  rating?: number;
  reactions: string[];
  body?: string;
  spoiler: boolean;
  at: number;
}
