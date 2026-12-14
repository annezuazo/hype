// Revisión diaria del radar (la lanza Vercel Cron, ver vercel.json).
// Mira dónde se puede ver cada título guardado y, si ha llegado a una plataforma nueva, avisa al móvil.
import { admin, pushToUser, shortName, streamProviders, vapid } from "./_lib/server.js";

const MAX_TITLES = 400;   // títulos distintos por revisión
const PARALLEL = 8;

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: "unauthorized" });
  const db = admin();
  if (!db || !process.env.TMDB_TOKEN) return res.status(503).json({ error: "not_configured" });
  const canPush = vapid();

  // Radar de todo el mundo (los más antiguos primero)
  const { data: rows, error } = await db.from("radar").select("user_id, tmdb_id, media_type, title, seen, checked_at").order("checked_at", { ascending: true, nullsFirst: true }).limit(5000);
  if (error) return res.status(500).json({ error: error.message });

  // Una consulta a TMDB por título, aunque lo tengan muchas personas
  const titles = [...new Set(rows.map(r => `${r.media_type}:${r.tmdb_id}`))].slice(0, MAX_TITLES);
  const providers = new Map();
  for (let i = 0; i < titles.length; i += PARALLEL) {
    await Promise.all(titles.slice(i, i + PARALLEL).map(async k => {
      const [type, id] = k.split(":");
      try { providers.set(k, await streamProviders(type, Number(id))); } catch { /* se reintenta mañana */ }
    }));
  }

  const userIds = [...new Set(rows.map(r => r.user_id))];
  const { data: profiles } = await db.from("profiles").select("id, platforms").in("id", userIds.length ? userIds : ["00000000-0000-0000-0000-000000000000"]);
  const mine = new Map((profiles ?? []).map(p => [p.id, p.platforms ?? []]));

  const arrivals = new Map(); // user → [{ title, provider }]
  const now = new Date().toISOString();
  let updated = 0;
  for (const r of rows) {
    const list = providers.get(`${r.media_type}:${r.tmdb_id}`);
    if (!list) continue;
    const seen = r.seen ?? [];
    const fresh = list.filter(p => !seen.includes(p.id));
    if (fresh.length) {
      const own = mine.get(r.user_id) ?? [];
      const pick = fresh.find(p => own.includes(p.id)) ?? fresh[0];
      if (!arrivals.has(r.user_id)) arrivals.set(r.user_id, []);
      arrivals.get(r.user_id).push({ title: r.title, provider: shortName(pick.name), own: own.includes(pick.id) });
    }
    const ids = list.map(p => p.id);
    const changed = ids.length !== seen.length || ids.some(id => !seen.includes(id));
    await db.from("radar").update(changed ? { seen: ids, checked_at: now } : { checked_at: now })
      .eq("user_id", r.user_id).eq("media_type", r.media_type).eq("tmdb_id", r.tmdb_id);
    updated++;
  }

  let sent = 0;
  if (canPush) {
    for (const [userId, list] of arrivals) {
      list.sort((a, b) => Number(b.own) - Number(a.own));
      const [first] = list;
      const body = list.length === 1
        ? `«${first.title}» acaba de llegar a ${first.provider}.`
        : `«${first.title}» y ${list.length - 1} más acaban de llegar a tus plataformas.`;
      try {
        const r = await pushToUser(db, userId, { title: "¡HYPE! Ya está 🔥", body, url: "/?ir=radar", tag: "hype-radar" });
        sent += r.sent;
      } catch (e) { console.error(e); }
    }
  }

  // «Recuérdamelo»: lo que sale hoy (hora de España)
  let reminded = 0;
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
  const { data: rems } = await db.from("reminders").select("user_id, tmdb_id, media_type, title, label").eq("date", day).eq("sent", false).limit(2000);
  if (rems?.length && canPush) {
    const byUser = new Map();
    for (const r of rems) { if (!byUser.has(r.user_id)) byUser.set(r.user_id, []); byUser.get(r.user_id).push(r); }
    for (const [userId, list] of byUser) {
      const [first] = list;
      const body = list.length === 1 ? `${first.label ? `${first.label}. ` : ""}Te lo recordamos como pediste.` : `Y ${list.length - 1} más que querías ver. Te lo recordamos como pediste.`;
      try { reminded += (await pushToUser(db, userId, { title: `¡Hoy sale «${first.title}»! 🔥`, body, url: "/?ir=avisos", tag: `hype-hoy-${day}` })).sent; } catch (e) { console.error(e); }
    }
  }
  if (rems?.length) await db.from("reminders").update({ sent: true }).eq("date", day).eq("sent", false);

  // «Mañana se estrena»: capítulos nuevos de lo que sigues y estrenos de lo que tienes en el radar
  let tomorrowSent = 0;
  try { tomorrowSent = canPush ? await tomorrowPush(db, rows, day) : 0; } catch (e) { console.error("mañana", e); }

  return res.status(200).json({ titles: titles.length, checked: providers.size, rows: updated, users_with_news: arrivals.size, sent, reminded, tomorrow: tomorrowSent });
}

const TMDB = "https://api.themoviedb.org/3/";
const tmdb = async path => {
  const r = await fetch(`${TMDB}${path}`, { headers: { Authorization: `Bearer ${process.env.TMDB_TOKEN}`, Accept: "application/json" } });
  if (!r.ok) throw new Error(`tmdb ${r.status}`);
  return r.json();
};
const addDay = (d, n) => { const t = new Date(`${d}T12:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };

export async function tomorrowPush(db, radarRows, today, push = pushToUser) {
  const tomorrow = addDay(today, 1);
  const { data: prog } = await db.from("progress").select("user_id, tmdb_id").limit(5000);
  // Quién espera qué: series que vas siguiendo + todo lo del radar
  const wants = new Map(); // "tv:123" → Set(user)
  const titleOf = new Map();
  const add = (k, u, title) => { if (!wants.has(k)) wants.set(k, new Set()); wants.get(k).add(u); if (title) titleOf.set(k, title); };
  for (const r of radarRows ?? []) add(`${r.media_type}:${r.tmdb_id}`, r.user_id, r.title);
  for (const p of prog ?? []) add(`tv:${p.tmdb_id}`, p.user_id);
  const keys = [...wants.keys()].slice(0, 300);
  const news = new Map(); // "tv:123" → texto
  for (let i = 0; i < keys.length; i += PARALLEL) {
    await Promise.all(keys.slice(i, i + PARALLEL).map(async k => {
      const [type, id] = k.split(":");
      try {
        if (type === "tv") {
          const d = await tmdb(`tv/${id}?language=es-ES`);
          const ep = d.next_episode_to_air;
          const name = d.name || titleOf.get(k) || "";
          if (ep?.air_date === tomorrow) news.set(k, ep.episode_number === 1 ? `Vuelve «${name}» con la temporada ${ep.season_number}` : `Nuevo capítulo de «${name}» (T${ep.season_number} · E${ep.episode_number})`);
          else if (d.first_air_date === tomorrow) news.set(k, `Se estrena «${name}»`);
        } else {
          const d = await tmdb(`movie/${id}?language=es-ES&append_to_response=release_dates`);
          const es = (d.release_dates?.results ?? []).find(x => x.iso_3166_1 === "ES");
          const hit = (es?.release_dates ?? []).some(x => [3, 4, 6].includes(x.type) && String(x.release_date).slice(0, 10) === tomorrow);
          if (hit) news.set(k, `Se estrena «${d.title || titleOf.get(k) || ""}»`);
        }
      } catch { /* se mira mañana */ }
    }));
  }
  const byUser = new Map();
  for (const [k, text] of news) for (const u of wants.get(k) ?? []) { if (!byUser.has(u)) byUser.set(u, []); byUser.get(u).push(text); }
  let sent = 0;
  for (const [userId, list] of byUser) {
    const body = list.length === 1 ? `${list[0]}.` : `${list[0]} y ${list.length - 1} más.`;
    try { sent += (await push(db, userId, { title: "Mañana se estrena 🔥", body, url: "/?ir=avisos", tag: `hype-manana-${tomorrow}` })).sent; } catch (e) { console.error(e); }
  }
  return sent;
}

