// POST /api/social-push  { to, kind: "follow" | "request" | "accept" }  (con la sesión del usuario)
// Avisa al móvil de la otra persona cuando la sigues, le pides seguirla o aceptas su solicitud.
// Antes de mandar nada comprobamos en la base de datos que eso ha pasado de verdad.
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
  const to = String(body?.to || "");
  const kind = body?.kind;
  if (!/^[0-9a-f-]{36}$/i.test(to) || to === me) return res.status(400).json({ error: "to" });

  const name = (await db.from("public_profiles").select("name").eq("id", me).maybeSingle()).data?.name || "Alguien";
  const exists = async (table, q) => {
    let s = db.from(table).select("*", { count: "exact", head: true });
    for (const [k, v] of Object.entries(q)) s = s.eq(k, v);
    const { count } = await s;
    return (count ?? 0) > 0;
  };

  try {
    let payload = null;
    if (kind === "follow" && await exists("follows", { follower: me, followee: to })) {
      payload = { title: `${name} ha empezado a seguirte`, body: "Mira qué le gusta y síguele tú también.", tag: `hype-sigue-${me}` };
    } else if (kind === "request" && await exists("follow_requests", { from_user: me, to_user: to })) {
      payload = { title: `${name} quiere seguirte`, body: "Tu perfil es privado. Tócalo para aceptar o rechazar.", tag: `hype-pide-${me}` };
    } else if (kind === "accept" && await exists("follows", { follower: to, followee: me })) {
      payload = { title: `${name} ha aceptado tu solicitud`, body: "Ya puedes ver lo que ve y sus opiniones.", tag: `hype-acepta-${me}` };
    }
    if (!payload) return res.status(200).json({ sent: 0 });
    const r = await pushToUser(db, to, { ...payload, url: "/?ir=avisos" });
    return res.status(200).json(r);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "send_failed" });
  }
}
