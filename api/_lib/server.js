// Utilidades del servidor (Vercel). Las carpetas que empiezan por "_" no son funciones públicas.
//
// Variables en Vercel → Settings → Environment Variables:
//   VITE_SUPABASE_URL          (Config)  la URL del proyecto de Supabase
//   SUPABASE_SERVICE_ROLE_KEY  (Secret)  la clave "service_role" / "secret" de Supabase
//   VITE_VAPID_PUBLIC_KEY      (Config)  clave pública de avisos
//   VAPID_PRIVATE_KEY          (Secret)  clave privada de avisos
//   VAPID_SUBJECT              (Config)  mailto:tu@correo.com
//   CRON_SECRET                (Secret)  una contraseña larga inventada (protege la revisión diaria)
//   TMDB_TOKEN                 (Secret)  ya la tienes
import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";

export function admin() {
  const raw = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
  const url = (raw.match(/https?:\/\/[^/\s]+/) || [])[0];
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

let vapidReady = null;
export function vapid() {
  if (vapidReady !== null) return vapidReady;
  const pub = process.env.VITE_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return (vapidReady = false);
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:hola@hype.app", pub, priv);
  return (vapidReady = true);
}

/** Envía un aviso a todos los móviles de una persona. Borra los móviles que ya no existen. */
export async function pushToUser(db, userId, payload, send = webpush.sendNotification) {
  const { data: subs, error } = await db.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", userId);
  if (error) throw error;
  let sent = 0;
  const gone = [];
  await Promise.all((subs ?? []).map(async s => {
    try {
      await send({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 60 * 60 * 24, urgency: "normal" });
      sent++;
    } catch (e) {
      if (e && (e.statusCode === 404 || e.statusCode === 410)) gone.push(s.id);
      else console.error("push error", e?.statusCode, e?.body || e?.message);
    }
  }));
  if (gone.length) await db.from("push_subscriptions").delete().in("id", gone);
  return { sent, removed: gone.length };
}

const TMDB = "https://api.themoviedb.org/3/";
/** Plataformas de suscripción/gratis donde se puede ver en España */
export async function streamProviders(type, id, fetchImpl = fetch) {
  const r = await fetchImpl(`${TMDB}${type}/${id}/watch/providers`, { headers: { Authorization: `Bearer ${process.env.TMDB_TOKEN}`, Accept: "application/json" } });
  if (!r.ok) throw new Error(`tmdb ${r.status}`);
  const j = await r.json();
  const es = j.results?.ES ?? {};
  const out = new Map();
  for (const k of ["flatrate", "free", "ads"]) for (const p of es[k] ?? []) if (!out.has(p.provider_id)) out.set(p.provider_id, p.provider_name);
  return [...out].map(([id, name]) => ({ id, name }));
}

/** Quita variantes tipo "Netflix Standard with Ads" o "... Amazon Channel" del nombre */
export const shortName = n => n.replace(/\s+(Standard with Ads|Basic with Ads|with Ads|Amazon Channel|Apple TV Channel)$/i, "");
