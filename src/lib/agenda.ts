import { tr, fmtDate } from "../i18n";
// Calendario: qué sale y cuándo de lo que te interesa (tu radar y las series que sigues)
import { details } from "../api";
import type { InboxItem, MediaType, RadarItem, WatchedItem } from "../types";

export type AgendaItem = {
  date: string; // AAAA-MM-DD
  media: { id: number; type: MediaType; title: string; poster?: string | null };
  kind: "capitulo" | "temporada" | "serie" | "peli";
  label: string;
  name?: string;
  /** ya ha salido (últimos días) */
  out?: boolean;
};

export const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
export const addDays = (iso: string, n: number) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

export async function myAgenda(radar: RadarItem[], progress: Record<number, { s: number; e: number }>, watched: Record<string, WatchedItem>): Promise<AgendaItem[]> {
  const t = today(), week = addDays(t, -7);
  const titles = new Map<string, { id: number; type: MediaType }>();
  for (const r of radar) titles.set(`${r.type}-${r.id}`, { id: r.id, type: r.type });
  for (const id of Object.keys(progress)) titles.set(`tv-${id}`, { id: Number(id), type: "tv" });
  const out: AgendaItem[] = [];
  await Promise.all([...titles.values()].slice(0, 40).map(async ({ id, type }) => {
    try {
      const d = await details(type, id);
      const media = { id, type, title: d.title, poster: d.poster };
      if (type === "movie") {
        if (d.release && d.release >= week) out.push({ date: d.release, media, kind: "peli", label: tr("Estreno"), out: d.release < t });
        return;
      }
      if (watched[`tv-${id}`] && !progress[id]) return; // ya la has visto entera
      const ep = (e: { s: number; e: number; air?: string; name?: string }, past: boolean) => {
        if (!e.air) return;
        const first = e.e === 1;
        out.push({ date: e.air, media, kind: first ? (e.s === 1 ? "serie" : "temporada") : "capitulo", label: first ? (e.s === 1 ? tr("Estreno") : tr("Temporada {0}", e.s)) : `T${e.s} · E${e.e}`, name: e.name, out: past });
      };
      if (d.nextEpisode?.air && d.nextEpisode.air >= t) ep(d.nextEpisode, false);
      if (d.lastEpisode?.air && d.lastEpisode.air >= week && d.lastEpisode.air <= t) ep(d.lastEpisode, true);
    } catch { /* sin datos */ }
  }));
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** Avisos para el buzón a partir del calendario */
export function agendaInbox(items: AgendaItem[], progress: Record<number, { s: number; e: number }>): InboxItem[] {
  const t = today(), tomorrow = addDays(t, 1);
  const out: InboxItem[] = [];
  for (const i of items) {
    const p = progress[i.media.id];
    if (i.out && i.media.type === "tv" && addDays(i.date, 3) >= t) {
      const m = i.label.match(/T(\d+) · E(\d+)/);
      out.push({
        id: `cap-${i.media.id}-${i.date}`, kind: "capitulo", at: Date.parse(i.date + "T09:00:00"), title: i.kind === "capitulo" ? tr("Nuevo capítulo de {0}", i.media.title) : `${i.label}: ${i.media.title}`,
        text: tr("{0}{1} ya disponible.{2}", i.label, i.name ? ` «${i.name}»` : "", p && m && Number(m[1]) === p.s ? tr(" Vas por el E{0}.", p.e) : ""),
        poster: i.media.poster, media: i.media,
      });
    }
    if (!i.out && i.date === tomorrow) {
      out.push({ id: `manana-${i.media.type}-${i.media.id}-${i.date}`, kind: "estreno", at: Date.now(), title: tr("Mañana se estrena"), text: `«${i.media.title}» · ${i.label}${i.name ? ` «${i.name}»` : ""}.`, poster: i.media.poster, media: i.media });
    }
  }
  return out;
}

export const dayLabel = (iso: string) => {
  const t = today();
  if (iso === t) return tr("Hoy");
  if (iso === addDays(t, 1)) return tr("Mañana");
  if (iso === addDays(t, -1)) return tr("Ayer");
  const d = new Date(iso + "T12:00:00");
  return fmtDate(d, { weekday: "long", day: "numeric", month: "short" });
};
