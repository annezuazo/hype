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

  return res.status(200).json({ titles: titles.length, checked: providers.size, rows: updated, users_with_news: arrivals.size, sent });
}
