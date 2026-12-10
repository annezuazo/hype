// POST /api/night-push  { night: id, event: "invite" | "match" }  (con la sesión del usuario)
// «Esta noche»: avisa a los demás de la sala cuando se crea y cuando coincidís.
import { admin, pushToUser, vapid } from "./_lib/server.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  const db = admin();
  if (!db || !vapid()) return res.status(200).json({ sent: 0, skipped: "not_configured" });
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const { data, error } = await db.auth.getUser(token);
  if (error || !data?.user) return res.status(401).json({ error: "unauthorized" });
  const me = data.user.id;
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  const { data: night } = await db.from("nights").select("*").eq("id", body?.night || "").maybeSingle();
  if (!night || !night.members.includes(me)) return res.status(404).json({ error: "not_found" });
  const others = night.members.filter(u => u !== me);
  const name = (await db.from("public_profiles").select("name").eq("id", me).maybeSingle()).data?.name || "Alguien";
  const url = `/?ir=noche&id=${night.id}`;

  let payload = null;
  if (body.event === "invite" && night.owner === me && night.status === "abierta") {
    payload = { title: `${name} te invita a elegir qué ver 🍿`, body: "Esta noche, en grupo: desliza y mira en cuál coincidís.", url, tag: `hype-noche-${night.id}` };
  } else if (body.event === "match" && night.status === "elegida" && night.chosen) {
    payload = { title: "¡Coincidencia! 🔥", body: `Esta noche toca «${night.chosen.title}».`, url, tag: `hype-noche-${night.id}` };
  }
  if (!payload) return res.status(200).json({ sent: 0 });
  try {
    let sent = 0;
    for (const u of others) sent += (await pushToUser(db, u, payload)).sent;
    return res.status(200).json({ sent });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "send_failed" });
  }
}
